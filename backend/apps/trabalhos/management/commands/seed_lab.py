"""
Preenche a base de dados com os catálogos do laboratório e, opcionalmente, dados de demonstração.

    python manage.py seed_lab           # catálogos, funções e permissões
    python manage.py seed_lab --demo    # + utilizadores, clientes e trabalhos de exemplo

É seguro correr mais do que uma vez: não duplica o que já existe.
"""

import datetime

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import Permission, Role, RolePermission, User
from apps.accounts.permissions import RESOURCES, default_permissions
from apps.clientes.models import Client, Dentist
from apps.etapas.models import Stage, StageIndex
from apps.materiais.models import Color, Material
from apps.trabalhos import services
from apps.trabalhos.models import Tooth, WorkOrder, WorkType

STAGES = [
    ("Avaliação inicial", "Validação da prescrição, ficheiros e materiais recebidos."),
    ("Gesso", "Preparação e acabamento do modelo de gesso."),
    ("Digitalização", "Digitalização do modelo ou impressão recebida."),
    ("Impressão 3D", "Preparação e produção aditiva do modelo ou peça."),
    ("CAD CAM", "Desenho digital e preparação para fabrico."),
    ("Fresagem", "Produção da peça através de fresagem digital."),
    ("Montagem", "Montagem e ajuste dos componentes protéticos."),
    ("Acabamento", "Acabamento técnico e estético da peça."),
    ("Controlo de qualidade", "Verificação final de adaptação, acabamento e prescrição."),
    ("Embalamento e envio", "Preparação, acondicionamento e expedição do trabalho."),
]

_FIXA = ["Avaliação inicial", "Gesso", "Digitalização", "CAD CAM", "Fresagem", "Acabamento", "Controlo de qualidade", "Embalamento e envio"]

WORK_TYPES = {
    "Coroa": ("Restauração unitária fixa", _FIXA),
    "Goteira": (
        "Dispositivo removível",
        ["Avaliação inicial", "Digitalização", "Impressão 3D", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
    ),
    "Faceta": ("Revestimento estético anterior", _FIXA),
    "Ponte": ("Prótese fixa de vários dentes", _FIXA),
    "Prótese acrílica": (
        "Prótese removível total ou parcial",
        ["Avaliação inicial", "Gesso", "Montagem", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
    ),
    "Provisório": ("Restauração temporária", ["Avaliação inicial", "Digitalização", "Impressão 3D", "Acabamento", "Embalamento e envio"]),
}

MATERIALS = [
    ("Zircónia multicamada", "Cerâmica de alta resistência"),
    ("Dissilicato de lítio", "Cerâmica vítrea estética"),
    ("PMMA", "Material para provisórios"),
    ("Resina acrílica", "Resina para próteses removíveis"),
    ("Cerâmica", "Cerâmica feldspática"),
]

COLORS = ["VITA A1", "VITA A2", "VITA A3", "Transparente"]

ROLES = [
    ("Administrador", "Acesso total à operação e configuração da plataforma.", "admin", "admin", True),
    ("Colaborador de laboratório", "Executa etapas de produção e regista informação técnica.", "worker", "worker", False),
    ("Rececionista", "Valida pedidos, acompanha consultas e comunica com clientes.", "worker", "reception", False),
    ("Cliente", "Acede apenas aos seus trabalhos e ao conteúdo partilhado.", "client", "client", False),
]


class Command(BaseCommand):
    help = "Cria catálogos, funções e permissões (e dados de demonstração com --demo)."

    verbose = True

    def say(self, text):
        if self.verbose:
            self.stdout.write(text)

    def add_arguments(self, parser):
        parser.add_argument("--demo", action="store_true", help="Cria também utilizadores, clientes e trabalhos de exemplo.")
        parser.add_argument("--password", default="lab12345", help="Palavra-passe das contas de demonstração (só para desenvolvimento).")

    @transaction.atomic
    def handle(self, *args, **options):
        self.seed_catalogs()
        self.seed_roles()
        self.verbose = options["verbosity"] > 0
        self.say(self.style.SUCCESS("Catálogos, funções e permissões prontos."))
        if options["demo"]:
            self.seed_demo(options["password"])

    # ---------------------------------------------------------------- catálogos
    def seed_catalogs(self):
        stages = {}
        for name, description in STAGES:
            stages[name], _ = Stage.objects.get_or_create(name=name, defaults={"description": description})
        for name, (description, sequence) in WORK_TYPES.items():
            work_type, _ = WorkType.objects.get_or_create(name=name, defaults={"description": description})
            for position, stage_name in enumerate(sequence):
                StageIndex.objects.update_or_create(work_type=work_type, stage=stages[stage_name], defaults={"position": position})
        for name, description in MATERIALS:
            Material.objects.get_or_create(name=name, defaults={"description": description})
        for name in COLORS:
            Color.objects.get_or_create(name=name)
        for quadrant in (1, 2, 3, 4):
            for position in range(1, 9):
                Tooth.objects.get_or_create(number=quadrant * 10 + position)

    def seed_roles(self):
        permissions = {}
        for code, name, description in RESOURCES:
            permissions[code], _ = Permission.objects.get_or_create(code=code, defaults={"name": name, "description": description})
        for name, description, base_type, mode, protected in ROLES:
            role, _ = Role.objects.get_or_create(
                name=name, defaults={"description": description, "base_type": base_type, "protected": protected}
            )
            matrix = default_permissions(mode)
            for code, (create, view, edit) in matrix.items():
                RolePermission.objects.get_or_create(
                    role=role,
                    permission=permissions[code],
                    defaults={"can_create": create, "can_view": view, "can_edit": edit},
                )

    # ------------------------------------------------------------------- demo
    def make_user(self, email, name, account_type, role_name, password, status="active"):
        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                "name": name,
                "account_type": account_type,
                "account_status": status,
                "role": Role.objects.get(name=role_name),
            },
        )
        if created:
            user.set_password(password)
            user.save()
        return user

    def make_client(self, email, name, client_type, nif, address, status, dentists, password):
        user = self.make_user(email, name, "client", "Cliente", password, status=status)
        client, _ = Client.objects.get_or_create(
            user=user, defaults={"client_type": client_type, "nif": nif, "address": address}
        )
        for dentist_name, dentist_email in dentists:
            dentist_user = self.make_user(dentist_email, dentist_name, "client", "Cliente", password)
            dentist, _ = Dentist.objects.get_or_create(user=dentist_user)
            dentist.clients.add(client)
        return client

    def advance(self, work, user, steps, assignee):
        """Faz o trabalho passar por `steps` (lista de etapas), ficando na última em curso."""
        for index, stage_name in enumerate(steps):
            stage = Stage.objects.get(name=stage_name)
            services.assume_stage(work, assignee, stage)
            if index < len(steps) - 1:
                services.complete_stage(
                    work, assignee, "next", next_stage=Stage.objects.get(name=steps[index + 1]), assignee=assignee
                )

    def seed_demo(self, password):
        if WorkOrder.objects.exists():
            self.say("Já existem encomendas: dados de demonstração não foram repetidos.")
            return

        admin = self.make_user("admin@lab.pt", "Marta Silva", "admin", "Administrador", password)
        rui = self.make_user("rui@lab.pt", "Rui Costa", "worker", "Colaborador de laboratório", password)
        self.make_user("ana@lab.pt", "Ana Lopes", "worker", "Colaborador de laboratório", password)

        exemplo = self.make_client(
            "geral@clinicaexemplo.pt", "Clínica Exemplo", "clinica", "123456789", "Av. da República, 120, Lisboa", "active",
            [("Dr. João Martins", "joao.martins@clinicaexemplo.pt"), ("Dra. Carla Reis", "carla.reis@clinicaexemplo.pt")], password,
        )
        luzia = self.make_client(
            "geral@santaluzia.pt", "Clínica Santa Luzia", "clinica", "245781960", "Rua de Santa Luzia, 42, Porto", "verification",
            [("Dra. Sofia Neves", "sofia.neves@santaluzia.pt")], password,
        )
        vale = self.make_client(
            "geral@consultoriovale.pt", "Consultório Dr. Vale", "consultorio", "198524765", "Praça Central, 8, Aveiro", "active",
            [("Dr. Miguel Vale", "miguel@consultoriovale.pt")], password,
        )

        now = timezone.now()
        in_hours = lambda hours: now + datetime.timedelta(hours=hours)
        deadline = timezone.localdate() + datetime.timedelta(days=10)
        T = lambda name: WorkType.objects.get(name=name)
        M = lambda name: Material.objects.get(name=name)
        C = lambda name: Color.objects.get(name=name)
        D = lambda client, index=0: client.dentists.order_by("user__name")[index]

        def new_order(client, dentist, patient, sex, age, hours, works, note=""):
            return services.create_order(
                admin, client=client, dentist=dentist, patient_ref=patient, sex=sex, age=age,
                appointment=in_hours(hours), works=works, note=note,
            )

        # ID-001: em produção, dois trabalhos
        o1 = new_order(
            exemplo, D(exemplo, 1), "Maria Antónia", "F", 42, 44,
            [
                {"work_type": T("Goteira"), "material": M("PMMA"), "color": C("Transparente"), "nature": "digital", "teeth": [14, 15, 16]},
                {"work_type": T("Coroa"), "material": M("Zircónia multicamada"), "color": C("VITA A2"), "nature": "digital", "teeth": [26]},
            ],
            note="Paciente com bruxismo noturno.",
        )
        services.accept_order(o1, admin, deadline)
        goteira, coroa = list(o1.works.order_by("id"))
        self.advance(goteira, admin, ["Avaliação inicial", "Digitalização", "Impressão 3D", "Acabamento"], rui)
        self.advance(coroa, admin, ["Avaliação inicial", "Gesso", "Digitalização", "CAD CAM"], admin)
        services.add_note(o1, rui, "A adaptação está confirmada. Avançar com polimento fino na zona cervical.", False, goteira)
        services.add_note(o1, admin, "O trabalho está em produção e será acompanhado em função da próxima consulta.", True)

        # ID-002: por aprovar
        new_order(luzia, D(luzia), "Paciente #1842", "M", 57, 96, [
            {"work_type": T("Coroa"), "material": M("Zircónia multicamada"), "color": C("VITA A1"), "nature": "digital", "teeth": [21]},
        ])

        # ID-003: físico, em espera
        o3 = new_order(vale, D(vale), "Paciente #1831", "F", 63, -24, [
            {"work_type": T("Prótese acrílica"), "material": M("Resina acrílica"), "color": C("VITA A2"), "nature": "physical",
             "teeth": [14, 15, 16],
             "physical": [
                 {"description": "Moldes superior e inferior em silicone", "shipping_date": timezone.localdate() - datetime.timedelta(days=10),
                  "additional_information": "Enviar os moldes na caixa azul da clínica."},
                 {"description": "Registo de mordida", "shipping_date": timezone.localdate() - datetime.timedelta(days=10)},
             ]},
        ])
        services.accept_order(o3, admin, deadline)
        work3 = o3.works.get()
        self.advance(work3, admin, ["Avaliação inicial", "Gesso", "Montagem"], admin)
        services.complete_stage(work3, admin, "hold", justification="Aguardar confirmação da cor pelo cliente")

        # ID-004: concluído
        o4 = new_order(exemplo, D(exemplo, 0), "Paciente #1829", "F", 34, -50, [
            {"work_type": T("Faceta"), "material": M("Dissilicato de lítio"), "color": C("VITA A1"), "nature": "digital", "teeth": [11, 12, 21, 22]},
        ])
        services.accept_order(o4, admin, deadline)
        work4 = o4.works.get()
        steps = ["Avaliação inicial", "Gesso", "Digitalização", "CAD CAM", "Fresagem", "Acabamento", "Controlo de qualidade", "Embalamento e envio"]
        self.advance(work4, admin, steps, admin)
        services.complete_stage(work4, admin, "finish")

        self.say(self.style.SUCCESS(f"Dados de demonstração criados. Palavra-passe das contas: {password} (só para desenvolvimento)."))
        self.say("Contas: admin@lab.pt (administrador), rui@lab.pt (colaborador), geral@clinicaexemplo.pt (cliente).")
