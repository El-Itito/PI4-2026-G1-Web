import datetime
import json

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.urls import reverse
from django.utils import timezone

from apps.trabalhos import services
from apps.accounts.models import Role, User
from apps.clientes.models import Client
from apps.clientes.views import valid_nif
from apps.etapas.models import Stage
from apps.trabalhos.models import Note, Work, WorkFile, WorkOrder, WorkType
from apps.trabalhos.services import ServiceError

PASSWORD = "teste-12345"


class LabTestCase(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_lab", "--demo", f"--password={PASSWORD}", verbosity=0)
        cls.admin = User.objects.get(email="admin@lab.pt")
        cls.rui = User.objects.get(email="rui@lab.pt")
        cls.exemplo = User.objects.get(email="geral@clinicaexemplo.pt")
        cls.vale = User.objects.get(email="geral@consultoriovale.pt")
        cls.o1 = WorkOrder.objects.get(client__user=cls.exemplo, patient__reference="Maria Antónia")
        cls.o2 = WorkOrder.objects.get(patient__reference="Paciente #1842")  # por aprovar (Santa Luzia)
        cls.o3 = WorkOrder.objects.get(patient__reference="Paciente #1831")  # Dr. Vale, em espera

    def login(self, user):
        self.client.force_login(user)


class AuthTests(LabTestCase):
    def test_pages_require_login(self):
        for name in ["dashboard", "work_list", "client_list", "role_list", "catalog"]:
            response = self.client.get(reverse(name))
            self.assertEqual(response.status_code, 302, name)
            self.assertIn(reverse("login"), response["Location"])

    def test_login_with_email(self):
        response = self.client.post(reverse("login"), {"username": "admin@lab.pt", "password": PASSWORD})
        self.assertRedirects(response, reverse("dashboard"))

    def test_wrong_password_shows_message(self):
        response = self.client.post(reverse("login"), {"username": "admin@lab.pt", "password": "errada"})
        self.assertContains(response, "Email ou palavra-passe inválidos.")

    def test_inactive_account_cannot_login(self):
        luzia = User.objects.get(email="geral@santaluzia.pt")  # por verificar
        luzia.set_password(PASSWORD)
        luzia.save()
        response = self.client.post(reverse("login"), {"username": "geral@santaluzia.pt", "password": PASSWORD})
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.wsgi_request.user.is_authenticated)

    def test_logout_requires_post(self):
        self.login(self.admin)
        self.assertEqual(self.client.get(reverse("logout")).status_code, 405)
        self.client.post(reverse("logout"))
        self.assertEqual(self.client.get(reverse("dashboard")).status_code, 302)


class PagesSmokeTests(LabTestCase):
    def test_every_page_renders_for_each_role(self):
        urls = [
            reverse("dashboard"), reverse("work_list"),
            reverse("work_detail", args=[self.o1.pk]),
            *[f"{reverse('work_detail', args=[self.o1.pk])}?tab={t}" for t in ("resumo", "producao", "notas", "comunicacao", "historico")],
        ]
        for user in (self.admin, self.rui, self.exemplo):
            self.login(user)
            for url in urls:
                self.assertEqual(self.client.get(url).status_code, 200, f"{user.email} {url}")

    def test_admin_only_pages(self):
        self.login(self.admin)
        for name in ["client_list", "client_create", "role_list", "role_create", "user_create", "catalog"]:
            self.assertEqual(self.client.get(reverse(name)).status_code, 200, name)
        self.assertEqual(self.client.get(reverse("work_create")).status_code, 200)
        self.assertEqual(self.client.get(reverse("work_edit", args=[self.o1.pk])).status_code, 200)
        self.assertEqual(self.client.get(reverse("catalog_edit", args=["tipos", WorkType.objects.first().pk])).status_code, 200)

    def test_roles_and_clients_forbidden_to_others(self):
        for user in (self.rui, self.exemplo):
            self.login(user)
            self.assertEqual(self.client.get(reverse("role_list")).status_code, 403)
            self.assertEqual(self.client.get(reverse("client_create")).status_code, 403)
        self.login(self.exemplo)
        self.assertEqual(self.client.get(reverse("client_list")).status_code, 403)


class VisibilityTests(LabTestCase):
    def test_client_only_sees_own_orders(self):
        self.login(self.exemplo)
        content = self.client.get(reverse("work_list")).content.decode()
        self.assertIn(self.o1.code, content)
        self.assertNotIn(self.o3.code, content)  # é do Consultório Dr. Vale
        self.assertEqual(self.client.get(reverse("work_detail", args=[self.o3.pk])).status_code, 404)

    def test_client_does_not_see_internal_notes_or_stages(self):
        self.login(self.exemplo)
        notes = self.client.get(reverse("work_detail", args=[self.o1.pk]) + "?tab=notas").content.decode()
        self.assertNotIn("polimento fino", notes)  # nota interna do Rui
        self.assertIn("será acompanhado", notes)  # nota partilhada
        production = self.client.get(reverse("work_detail", args=[self.o1.pk]) + "?tab=producao").content.decode()
        self.assertNotIn("Acabamento", production)
        self.assertIn("Em curso", production)

    def test_client_cannot_download_internal_file(self):
        internal = WorkFile.objects.create(
            order=self.o1, uploaded_by=self.rui, file=SimpleUploadedFile("int.stl", b"x"), original_name="int.stl", size=1, is_public=False
        )
        self.login(self.exemplo)
        self.assertEqual(self.client.get(reverse("file_download", args=[internal.pk])).status_code, 404)
        self.login(self.rui)
        self.assertEqual(self.client.get(reverse("file_download", args=[internal.pk])).status_code, 200)


class PermissionTests(LabTestCase):
    def test_worker_cannot_create_or_accept(self):
        self.login(self.rui)
        self.assertEqual(self.client.get(reverse("work_create")).status_code, 403)
        self.client.post(reverse("work_accept", args=[self.o2.pk]), {"deadline": str(timezone.localdate())})
        self.o2.refresh_from_db()
        self.assertFalse(self.o2.is_accepted)

    def test_valid_nif(self):
        self.assertTrue(valid_nif("501964843"))
        self.assertTrue(valid_nif("123 456 789"))
        self.assertFalse(valid_nif("123456780"))
        self.assertFalse(valid_nif("12345"))


class WorkflowTests(LabTestCase):
    def test_accept_requires_deadline(self):
        self.login(self.admin)
        self.client.post(reverse("work_accept", args=[self.o2.pk]), {})
        self.o2.refresh_from_db()
        self.assertFalse(self.o2.is_accepted)
        past = timezone.localdate() - datetime.timedelta(days=1)
        self.client.post(reverse("work_accept", args=[self.o2.pk]), {"deadline": past.isoformat()})
        self.o2.refresh_from_db()
        self.assertFalse(self.o2.is_accepted)

    def test_accept_sets_deadline_and_first_stage(self):
        self.login(self.admin)
        deadline = timezone.localdate() + datetime.timedelta(days=5)
        self.client.post(reverse("work_accept", args=[self.o2.pk]), {"deadline": deadline.isoformat()})
        self.o2.refresh_from_db()
        self.assertTrue(self.o2.is_accepted)
        self.assertEqual(self.o2.deadline, deadline)
        self.assertEqual(self.o2.accepted_by, self.admin)
        work = self.o2.works.get()
        self.assertEqual(work.status, Work.Status.IN_PRODUCTION)
        self.assertEqual(work.current_record.stage.name, "Avaliação inicial")
        self.assertIsNone(work.current_record.worker)  # disponível para assumir

    def test_stage_flow_next_hold_resume_finish(self):
        services.accept_order(self.o2, self.admin, timezone.localdate() + datetime.timedelta(days=5))
        work = self.o2.works.get()
        services.assume_stage(work, self.rui, Stage.objects.get(name="Avaliação inicial"))
        record = work.current_record
        self.assertEqual(record.worker, self.rui)
        self.assertIsNotNone(record.started_at)

        services.complete_stage(work, self.rui, "next", next_stage=Stage.objects.get(name="Gesso"), assignee=None, note="Tudo ok")
        work.refresh_from_db()
        self.assertEqual(work.current_record.stage.name, "Gesso")
        self.assertIsNone(work.current_record.worker)  # disponível para outro colaborador
        self.assertTrue(Note.objects.filter(work=work, content="Tudo ok", is_public=False).exists())

        services.assume_stage(work, self.rui, Stage.objects.get(name="Gesso"))
        with self.assertRaises(ServiceError):
            services.complete_stage(work, self.rui, "hold", justification="  ")
        services.complete_stage(work, self.rui, "hold", justification="Aguardar cor")
        work.refresh_from_db()
        self.assertEqual(work.status, Work.Status.ON_HOLD)
        services.resume_work(work, self.rui)
        services.complete_stage(work, self.rui, "finish")
        work.refresh_from_db()
        self.o2.refresh_from_db()
        self.assertEqual(work.status, Work.Status.COMPLETED)
        self.assertIsNotNone(self.o2.finished_at)

    def test_only_the_assignee_can_complete(self):
        outsider = User.objects.get(email="ana@lab.pt")
        work = self.o1.works.order_by("id").first()  # da Rui
        with self.assertRaises(ServiceError):
            services.complete_stage(work, outsider, "finish")
        self.login(outsider)
        response = self.client.post(reverse("work_complete", args=[self.o1.pk, work.pk]), {"outcome": "finish"}, follow=True)
        self.assertContains(response, "Só o responsável pode concluir esta etapa.")

    def test_cannot_assume_completed_stage(self):
        work = self.o1.works.order_by("id").first()
        with self.assertRaises(ServiceError):
            services.assume_stage(work, self.admin, Stage.objects.get(name="Avaliação inicial"))


class OrderFormTests(LabTestCase):
    def payload(self, **extra):
        types = {t.name: t for t in WorkType.objects.all()}
        works = [{"id": None, "type": types["Coroa"].pk, "material": 1, "color": 2, "teeth": [14, 15], "physical": []}]
        data = {
            "client": Client.objects.get(user=self.exemplo).pk, "dentist": Client.objects.get(user=self.exemplo).dentists.first().pk,
            "patient": "Teste Django", "sex": "F", "age": "50", "nature": "digital",
            "appointment": (timezone.localtime() + datetime.timedelta(days=3)).strftime("%Y-%m-%dT%H:%M"),
            "works_json": json.dumps(works), "note": "Urgente", "file_category": "Prescrição",
        }
        data.update(extra)
        return data

    def test_admin_creates_order(self):
        self.login(self.admin)
        upload = SimpleUploadedFile("scan.stl", b"solid", content_type="application/octet-stream")
        response = self.client.post(reverse("work_create"), self.payload(files=upload))
        order = WorkOrder.objects.get(patient__reference="Teste Django")
        self.assertRedirects(response, reverse("work_detail", args=[order.pk]))
        self.assertEqual(order.created_by, self.admin)
        self.assertEqual(order.works.get().tooth_numbers, [14, 15])
        self.assertFalse(order.is_accepted)
        self.assertEqual(order.files.get().original_name, "scan.stl")
        self.assertTrue(order.notes.get().is_public)

    def test_client_creates_order_for_own_clinic_only(self):
        self.login(self.exemplo)
        other = Client.objects.get(user=self.vale)
        response = self.client.post(reverse("work_create"), self.payload(client=other.pk))
        order = WorkOrder.objects.get(patient__reference="Teste Django")
        self.assertEqual(order.client.user, self.exemplo)  # ignora o cliente indicado
        self.assertEqual(response.status_code, 302)

    def test_validation_errors_are_shown(self):
        self.login(self.admin)
        empty = json.dumps([{"id": None, "type": WorkType.objects.first().pk, "material": 1, "color": "", "teeth": [], "physical": []}])
        response = self.client.post(reverse("work_create"), self.payload(works_json=empty))
        self.assertContains(response, "Selecione pelo menos um dente no trabalho A.")
        self.assertFalse(WorkOrder.objects.filter(patient__reference="Teste Django").exists())
        response = self.client.post(reverse("work_create"), self.payload(age="500"))
        self.assertContains(response, "Indique uma idade válida.")

    def test_edit_locks_structure_after_acceptance(self):
        self.login(self.admin)
        work = self.o1.works.order_by("id").first()
        types = {t.name: t for t in WorkType.objects.all()}
        data = {
            "client": self.o1.client_id, "dentist": self.o1.dentist_id, "patient": "Maria Editada", "sex": "F", "age": "43",
            "nature": "digital", "appointment": timezone.localtime(self.o1.next_appointment).strftime("%Y-%m-%dT%H:%M"),
            "works_json": json.dumps([{"id": work.pk, "type": types["Ponte"].pk, "material": work.material_id, "color": "", "teeth": [11, 12], "physical": []}]),
        }
        self.client.post(reverse("work_edit", args=[self.o1.pk]), data)
        work.refresh_from_db()
        self.o1.refresh_from_db()
        self.assertEqual(self.o1.patient.reference, "Maria Editada")
        self.assertEqual(work.tooth_numbers, [11, 12])
        self.assertEqual(work.work_type.name, "Goteira")  # o tipo não muda depois de aceite
        self.assertEqual(self.o1.works.count(), 2)  # o outro trabalho não foi removido


class NotesAndMessagesTests(LabTestCase):
    def test_note_permissions(self):
        self.login(self.rui)
        self.client.post(reverse("note_create", args=[self.o1.pk]), {"content": "Minha nota"})
        mine = Note.objects.get(content="Minha nota")
        self.assertFalse(mine.is_public)
        admin_note = Note.objects.get(order=self.o1, author=self.admin, content__contains="será acompanhado")
        self.client.post(reverse("note_delete", args=[self.o1.pk, admin_note.pk]))
        self.assertTrue(Note.objects.filter(pk=admin_note.pk).exists())  # não pode apagar a de outro
        self.client.post(reverse("note_edit", args=[self.o1.pk, mine.pk]), {"content": "Editada", "is_public": "on"})
        mine.refresh_from_db()
        self.assertEqual((mine.content, mine.is_public), ("Editada", True))
        self.client.post(reverse("note_delete", args=[self.o1.pk, mine.pk]))
        self.assertFalse(Note.objects.filter(pk=mine.pk).exists())

    def test_client_cannot_write_internal_notes_but_can_message(self):
        self.login(self.exemplo)
        self.client.post(reverse("note_create", args=[self.o1.pk]), {"content": "Tentativa"})
        self.assertFalse(Note.objects.filter(content="Tentativa").exists())
        self.client.post(reverse("message_send", args=[self.o1.pk]), {"content": "Bom dia"})
        self.assertEqual(self.o1.messages.get().content, "Bom dia")

    @override_settings(MAX_UPLOAD_BYTES=10)
    def test_upload_limit(self):
        self.login(self.rui)
        big = SimpleUploadedFile("grande.stl", b"x" * 100)
        response = self.client.post(reverse("file_upload", args=[self.o1.pk]), {"files": big, "category": "Ficheiro STL"}, follow=True)
        self.assertContains(response, "excede o limite")
        self.assertFalse(self.o1.files.exists())


class ClientAndRoleTests(LabTestCase):
    def test_create_client_with_dentist(self):
        self.login(self.admin)
        response = self.client.post(
            reverse("client_create"),
            {
                "name": "Clínica Horizonte", "client_type": "clinica", "nif": "501964843", "email": "geral@horizonte.pt",
                "phone": "210000000", "address": "Rua A", "status": "active", "password": "",
                "dentist_id": [""], "dentist_name": ["Dr. Pedro Alves"], "dentist_email": ["pedro@horizonte.pt"], "dentist_phone": [""],
            },
        )
        client = Client.objects.get(nif="501964843")
        self.assertRedirects(response, reverse("client_detail", args=[client.pk]))
        self.assertEqual(client.dentists.get().user.name, "Dr. Pedro Alves")
        self.assertFalse(client.user.has_usable_password())  # recebe email para definir a palavra-passe
        from django.core import mail

        self.assertEqual(sorted(m.to[0] for m in mail.outbox), ["geral@horizonte.pt", "pedro@horizonte.pt"])
        self.assertIn("/definir-palavra-passe/", mail.outbox[0].body)

    def test_client_form_validation(self):
        self.login(self.admin)
        base = {"name": "X", "client_type": "clinica", "nif": "123456789", "email": "x@x.pt", "status": "active"}
        response = self.client.post(reverse("client_create"), base)  # NIF duplicado
        self.assertContains(response, "Já existe um cliente com este NIF.", status_code=400)
        response = self.client.post(reverse("client_create"), {**base, "nif": "123456780"})
        self.assertContains(response, "O NIF não é válido.", status_code=400)

    def test_dentists_in_order_form_follow_client(self):
        self.login(self.admin)
        response = self.client.get(reverse("work_create"))
        by_client = {c["name"]: [d["name"] for d in c["dentists"]] for c in response.context["catalog"]["clients"]}
        self.assertEqual(by_client["Clínica Exemplo"], ["Dr. João Martins", "Dra. Carla Reis"])
        self.assertNotIn("Clínica Santa Luzia", by_client)  # está por verificar: não recebe pedidos

    def test_role_matrix_is_saved(self):
        self.login(self.admin)
        self.client.post(
            reverse("role_create"),
            {"name": "Técnico", "base_type": "worker", "description": "x", "perm_trabalhos_edit": "on", "perm_catalogos_view": "on"},
        )
        role = Role.objects.get(name="Técnico")
        links = {link.permission.code: link for link in role.permissions.all()}
        self.assertTrue(links["trabalhos"].can_edit and links["trabalhos"].can_view)  # editar implica consultar
        self.assertFalse(links["clientes"].can_view)
        self.assertEqual(self.client.get(reverse("role_edit", args=[Role.objects.get(name="Administrador").pk])).status_code, 200)

    def test_protected_role_cannot_be_changed(self):
        admin_role = Role.objects.get(name="Administrador")
        self.login(self.admin)
        self.client.post(reverse("role_edit", args=[admin_role.pk]), {"name": "Hackeada"})
        admin_role.refresh_from_db()
        self.assertEqual(admin_role.name, "Administrador")

    def test_catalog_work_type_with_stages(self):
        self.login(self.admin)
        stages = list(Stage.objects.all()[:3])
        data = {"name": "Inlay", "description": "Restauração parcial"}
        for position, stage in enumerate(reversed(stages), start=1):
            data[f"stage_{stage.pk}"] = "on"
            data[f"pos_{stage.pk}"] = str(position)
        self.client.post(reverse("catalog_create", args=["tipos"]), data)
        work_type = WorkType.objects.get(name="Inlay")
        self.assertEqual([s.pk for s in work_type.stage_sequence], [s.pk for s in reversed(stages)])
        response = self.client.post(reverse("catalog_create", args=["tipos"]), {"name": "Sem etapas"})
        self.assertContains(response, "Adicione pelo menos uma etapa de produção.")


class DashboardTests(LabTestCase):
    def test_admin_dashboard_lists_pending_and_accepts(self):
        self.login(self.admin)
        content = self.client.get(reverse("dashboard")).content.decode()
        self.assertIn("Trabalhos a aguardar aceitação", content)
        self.assertIn(self.o2.code, content)

    def test_worker_dashboard_has_no_accept_section(self):
        self.login(self.rui)
        content = self.client.get(reverse("dashboard")).content.decode()
        self.assertNotIn("Trabalhos a aguardar aceitação", content)
        self.assertIn("Atribuídos a mim", content)
