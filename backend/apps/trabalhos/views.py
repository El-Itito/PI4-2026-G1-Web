"""Vistas dos trabalhos: lista, detalhe, criar/editar e ações de produção."""

import datetime
import json

from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied
from django.db.models import Q
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from django.views.decorators.http import require_POST

from apps.accounts.models import User
from apps.accounts.permissions import can_edit_note, can_edit_order, can_see_internal, visible_orders
from apps.clientes.models import Client
from apps.etapas.models import Stage
from apps.materiais.models import Color, Material
from apps.trabalhos import services
from apps.trabalhos.models import Note, Work, WorkFile, WorkOrder, WorkType
from apps.trabalhos.services import ServiceError

TABS = [
    ("resumo", "Resumo"),
    ("producao", "Produção"),
    ("notas", "Notas e ficheiros"),
    ("comunicacao", "Comunicação"),
    ("historico", "Histórico"),
]
FILE_CATEGORIES = ["Ficheiro STL", "Fotografia clínica", "Prescrição", "Ficheiro de produção", "Outro documento"]


def _orders_for(user):
    return (
        visible_orders(user, WorkOrder.objects.all())
        .select_related("client__user", "patient", "dentist__user", "created_by")
        .prefetch_related(
            "works__work_type", "works__material", "works__color", "works__teeth", "works__physical_materials",
            "works__stage_records__stage", "works__stage_records__worker",
        )
    )


def _get_order(request, pk):
    return get_object_or_404(_orders_for(request.user), pk=pk)


def _back(order, tab="resumo", work=None):
    url = f"{reverse('work_detail', args=[order.pk])}?tab={tab}"
    return redirect(f"{url}&work={work.pk}" if work else url)


# ====================================================================== lista


@login_required
def work_list(request):
    user = request.user
    query = request.GET.get("q", "").strip().lower()
    status = request.GET.get("estado", "")
    work_type = request.GET.get("tipo", "")
    nature = request.GET.get("natureza", "")
    client = request.GET.get("cliente", "")
    sort = request.GET.get("ordem", "consulta")

    orders = list(_orders_for(user))

    def keep(order):
        if status and order.status != status:
            return False
        if client and str(order.client_id) != client:
            return False
        works = list(order.works.all())
        if work_type and not any(str(w.work_type_id) == work_type for w in works):
            return False
        if nature and not any(w.nature == nature for w in works):
            return False
        if query:
            text = " ".join([order.code, order.client.name, order.patient.reference, order.dentist.user.name if order.dentist else ""] + [w.work_type.name for w in works])
            return query in text.lower()
        return True

    shown = [o for o in orders if keep(o)]
    far = timezone.now().replace(year=9999)
    if sort == "limite":
        shown.sort(key=lambda o: (o.deadline is None, o.deadline or far.date(), o.next_appointment))
    else:
        shown.sort(key=lambda o: o.next_appointment)

    for order in shown:
        works = list(order.works.all())
        order.work_list = works
        order.completed_count = sum(1 for w in works if w.status == Work.Status.COMPLETED)
        for work in works:
            record = work.open_record
            work.stage_name = "Finalizado" if work.is_finished else (record.stage.name if record else "Avaliação inicial")
            work.assignee_name = record.worker.name if record and record.worker else "Não atribuído"

    counts = {
        "total": len(orders),
        "pending": sum(1 for o in orders if not o.is_accepted),
        "production": sum(1 for o in orders if o.status == Work.Status.IN_PRODUCTION),
        "done": sum(1 for o in orders if o.status == Work.Status.COMPLETED),
    }
    return render(
        request,
        "trabalhos/work_list.html",
        {
            "orders": shown,
            "counts": counts,
            "statuses": Work.Status.choices,
            "natures": Work.Nature.choices,
            "work_types": WorkType.objects.all(),
            "clients": Client.objects.select_related("user") if not user.is_client else [],
            "f": {"q": request.GET.get("q", ""), "estado": status, "tipo": work_type, "natureza": nature, "cliente": client, "ordem": sort},
            "today": timezone.localdate(),
            "can_create": user.can("trabalhos", "create"),
        },
    )


# ==================================================================== detalhe


def _stage_rows(work):
    sequence = services.stage_sequence(work)
    records = list(work.stage_records.all())
    done_ids = {r.stage_id for r in records if r.ended_at}
    open_record = work.open_record
    stages = list(sequence)
    for record in records:
        if record.stage not in stages:
            stages.append(record.stage)
    rows = []
    for index, stage in enumerate(stages):
        stage_records = [r for r in records if r.stage_id == stage.pk]
        last = stage_records[-1] if stage_records else None
        done = stage.pk in done_ids
        active = bool(open_record and open_record.stage_id == stage.pk and not work.is_finished)
        rows.append(
            {
                "index": index + 1,
                "stage": stage,
                "state": "done" if done else "active" if active else "next",
                "record": last,
                "started": last.worker_id is not None if last else False,
            }
        )
    return rows, done_ids, sequence, open_record


def _production_panel(work, user, done_ids, sequence, open_record):
    """O que o utilizador pode fazer agora neste trabalho."""
    panel = {"mode": "other"}
    if not work.order.is_accepted:
        return {"mode": "pending"}
    if work.is_finished:
        return {"mode": "finished"}
    is_admin = user.is_admin or user.is_superuser
    can_work = user.can("producao", "edit")
    if work.status == Work.Status.ON_HOLD:
        mine = open_record and open_record.worker_id == user.pk
        return {"mode": "hold", "can_resume": can_work and (mine or is_admin), "record": open_record}
    stages = Stage.objects.exclude(pk__in=done_ids)
    if open_record is None or open_record.worker_id is None:
        return {"mode": "available", "can_work": can_work, "stages": stages, "suggested": open_record.stage if open_record else (stages.first())}
    if can_work and (open_record.worker_id == user.pk or is_admin):
        current_index = next((i for i, s in enumerate(sequence) if s.pk == open_record.stage_id), -1)
        following = [s for s in sequence[current_index + 1:] if s.pk not in done_ids]
        assignees = User.objects.filter(account_type__in=["worker", "admin"], account_status="active").order_by("name")
        return {
            "mode": "mine",
            "record": open_record,
            "stages": stages.exclude(pk=open_record.stage_id),
            "suggested": following[0] if following else None,
            "assignees": assignees,
        }
    return {"mode": "other", "record": open_record}


@login_required
def work_detail(request, pk):
    user = request.user
    order = _get_order(request, pk)
    tab = request.GET.get("tab", "resumo")
    if tab not in dict(TABS):
        tab = "resumo"
    internal = can_see_internal(user)

    works = list(order.works.all())
    active = next((w for w in works if str(w.pk) == request.GET.get("work")), works[0] if works else None)
    if active is None:
        raise Http404
    rows, done_ids, sequence, open_record = _stage_rows(active)
    total = len(rows) or 1
    percent = 100 if active.is_finished else round(len(done_ids) / total * 100)

    notes = order.notes.select_related("author", "work")
    files = order.files.select_related("uploaded_by")
    history = order.history.select_related("actor")
    if not internal:
        notes, files, history = notes.filter(is_public=True), files.filter(is_public=True), history.filter(is_public=True)
    notes = list(notes.order_by("-created_at"))
    for note in notes:
        note.editable = can_edit_note(user, note)

    context = {
        "order": order,
        "works": works,
        "active": active,
        "tab": tab,
        "tabs": TABS,
        "internal": internal,
        "stage_rows": rows,
        "percent": percent,
        "done_count": len(done_ids),
        "panel": _production_panel(active, user, done_ids, sequence, open_record) if internal else None,
        "notes": notes,
        "files": list(files.order_by("-uploaded_at")),
        "history": list(history.order_by("-created_at", "-id")),
        "recent_history": list(history.order_by("-created_at", "-id")[:3]),
        "chat": list(order.messages.select_related("author").prefetch_related("attachments__file")),
        "categories": FILE_CATEGORIES,
        "can_edit": can_edit_order(user, order),
        "can_accept": (user.is_admin or user.is_superuser) and not order.is_accepted,
        "can_write_notes": user.can("notas_internas", "create"),
        "can_upload": user.can("trabalhos", "create") or user.can("notas_internas", "create"),
        "can_message": user.can("comunicacao", "create"),
        "today": timezone.localdate(),
        "default_deadline": max(timezone.localdate(), (timezone.localtime(order.next_appointment) - datetime.timedelta(days=1)).date()),
        "teeth_upper": [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28],
        "teeth_lower": [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38],
        "active_teeth": active.tooth_numbers,
    }
    return render(request, "trabalhos/work_detail.html", context)


# ================================================================ ações (POST)


def _run(request, order, action, success, tab="resumo", work=None):
    """Executa uma ação de negócio, mostrando o resultado como mensagem."""
    try:
        action()
    except ServiceError as error:
        messages.error(request, str(error))
    else:
        messages.success(request, success)
    return _back(order, tab, work)


def _get_work(order, pk):
    return get_object_or_404(order.works.all(), pk=pk)


@login_required
@require_POST
def work_accept(request, pk):
    order = _get_order(request, pk)
    deadline = services.parse_deadline(request.POST.get("deadline"))
    return _run(request, order, lambda: services.accept_order(order, request.user, deadline), "Trabalho aceite.")


@login_required
@require_POST
def work_assume(request, pk, work_pk):
    order = _get_order(request, pk)
    work = _get_work(order, work_pk)
    stage = Stage.objects.filter(pk=request.POST.get("stage") or 0).first()
    if stage is None:
        messages.error(request, "Escolha a etapa que vai executar.")
        return _back(order, "producao", work)
    return _run(request, order, lambda: services.assume_stage(work, request.user, stage), "Etapa assumida.", "producao", work)


@login_required
@require_POST
def work_complete(request, pk, work_pk):
    order = _get_order(request, pk)
    work = _get_work(order, work_pk)
    outcome = request.POST.get("outcome", "next")
    next_stage = Stage.objects.filter(pk=request.POST.get("next_stage") or 0).first()
    assignee = User.objects.filter(pk=request.POST.get("assignee") or 0).first()
    message = {"hold": "Trabalho colocado em espera.", "finish": "Trabalho concluído.", "next": "Etapa concluída e encaminhada."}.get(outcome, "")
    return _run(
        request, order,
        lambda: services.complete_stage(
            work, request.user, outcome, next_stage=next_stage, assignee=assignee,
            justification=request.POST.get("justification", ""), note=request.POST.get("note", ""),
        ),
        message, "producao", work,
    )


@login_required
@require_POST
def work_resume(request, pk, work_pk):
    order = _get_order(request, pk)
    work = _get_work(order, work_pk)
    return _run(request, order, lambda: services.resume_work(work, request.user), "Trabalho retomado.", "producao", work)


@login_required
@require_POST
def note_create(request, pk):
    order = _get_order(request, pk)
    work = order.works.filter(pk=request.POST.get("work") or 0).first()
    return _run(
        request, order,
        lambda: services.add_note(order, request.user, request.POST.get("content", ""), request.POST.get("is_public") == "on", work),
        "Nota publicada para o cliente." if request.POST.get("is_public") == "on" else "Nota interna adicionada.", "notas",
    )


def _get_note(request, pk, note_pk):
    order = _get_order(request, pk)
    note = get_object_or_404(Note.objects.filter(order=order), pk=note_pk)
    if not note.is_public and not can_see_internal(request.user):
        raise Http404
    return order, note


@login_required
@require_POST
def note_edit(request, pk, note_pk):
    order, note = _get_note(request, pk, note_pk)
    return _run(
        request, order,
        lambda: services.edit_note(note, request.user, request.POST.get("content", ""), request.POST.get("is_public") == "on"),
        "Nota atualizada.", "notas",
    )


@login_required
@require_POST
def note_delete(request, pk, note_pk):
    order, note = _get_note(request, pk, note_pk)
    return _run(request, order, lambda: services.delete_note(note, request.user), "Nota eliminada.", "notas")


@login_required
@require_POST
def file_upload(request, pk):
    order = _get_order(request, pk)
    files = request.FILES.getlist("files")
    if not files:
        messages.error(request, "Selecione pelo menos um ficheiro.")
        return _back(order, "notas")
    return _run(
        request, order,
        lambda: services.upload_files(
            order, request.user, files,
            category=request.POST.get("category", ""), is_public=request.POST.get("visibility") == "public",
        ),
        "Ficheiros adicionados.", "notas",
    )




# ============================================================== criar / editar


def _client_choices(user):
    """Clientes em nome dos quais o utilizador pode criar trabalhos."""
    clients = Client.objects.select_related("user").prefetch_related("dentists__user")
    if user.is_admin or user.is_superuser or user.is_worker:
        return clients.filter(user__account_status=User.AccountStatus.ACTIVE)
    return clients.filter(Q(user=user) | Q(dentists__user=user))


def _form_catalog(clients):
    return {
        "clients": [
            {"id": c.pk, "name": c.user.name, "dentists": [{"id": d.pk, "name": d.user.name} for d in c.dentists.all()]}
            for c in clients
        ],
        "types": [{"id": t.pk, "name": t.name} for t in WorkType.objects.all()],
        "materials": [{"id": m.pk, "name": m.name} for m in Material.objects.all()],
        "colors": [{"id": c.pk, "name": c.name} for c in Color.objects.all()],
    }


def _initial_works(order):
    default_color = Color.objects.filter(name="VITA A2").first() or Color.objects.first()
    if order is None:
        first_type, first_material = WorkType.objects.first(), Material.objects.first()
        return [{"id": None, "type": first_type.pk if first_type else "", "material": first_material.pk if first_material else "",
                 "color": default_color.pk if default_color else "", "teeth": [], "physical": []}]
    return [
        {
            "id": w.pk, "type": w.work_type_id, "material": w.material_id, "color": w.color_id or "",
            "teeth": w.tooth_numbers,
            "physical": [
                {"description": p.description, "shipping_date": p.shipping_date.isoformat(), "additional_information": p.additional_information}
                for p in w.physical_materials.all()
            ],
        }
        for w in order.works.all()
    ]


def _parse_works(raw, nature):
    try:
        entries = json.loads(raw or "[]")
    except ValueError as error:
        raise ServiceError("Os dados dos trabalhos são inválidos.") from error
    items = []
    for entry in entries:
        work_type = WorkType.objects.filter(pk=entry.get("type") or 0).first()
        material = Material.objects.filter(pk=entry.get("material") or 0).first()
        if work_type is None or material is None:
            raise ServiceError("Escolha o tipo e o material de cada trabalho.")
        teeth = []
        for number in entry.get("teeth", []):
            try:
                teeth.append(int(number))
            except (TypeError, ValueError):
                raise ServiceError("Há dentes inválidos na seleção.") from None
        physical = [
            {
                "description": str(item.get("description", "")),
                "shipping_date": parse_date(str(item.get("shipping_date", ""))),
                "additional_information": str(item.get("additional_information", "")),
            }
            for item in entry.get("physical", [])
        ] if nature == Work.Nature.PHYSICAL else []
        items.append(
            {
                "id": entry.get("id") or None,
                "work_type": work_type,
                "material": material,
                "color": Color.objects.filter(pk=entry.get("color") or 0).first(),
                "nature": nature,
                "teeth": teeth,
                "physical": physical,
            }
        )
    return items


@login_required
def work_form(request, pk=None):
    user = request.user
    order = _get_order(request, pk) if pk else None
    if order is None and not user.can("trabalhos", "create"):
        raise PermissionDenied
    if order is not None and not can_edit_order(user, order):
        raise PermissionDenied

    clients = list(_client_choices(user).distinct())
    errors = []
    posted = request.method == "POST"
    data = request.POST if posted else None

    if posted:
        try:
            client = order.client if order else next((c for c in clients if str(c.pk) == data.get("client")), None)
            if client is None and user.is_client and clients:
                client = clients[0]  # um cliente só pode pedir trabalhos em nome da sua entidade
            if client is None:
                raise ServiceError("Escolha o cliente.")
            dentist = None
            if data.get("dentist"):
                dentist = client.dentists.filter(pk=data.get("dentist")).first()
                if dentist is None:
                    raise ServiceError("O médico dentista não pertence a este cliente.")
            elif client.dentists.exists():
                raise ServiceError("Indique o médico dentista.")
            nature = data.get("nature", Work.Nature.DIGITAL)
            if nature not in dict(Work.Nature.choices):
                raise ServiceError("Natureza inválida.")
            try:
                age = int(data.get("age", ""))
                assert 0 <= age <= 120
            except (ValueError, AssertionError):
                raise ServiceError("Indique uma idade válida.") from None
            if data.get("sex") not in {"F", "M", "O"}:
                raise ServiceError("Indique o sexo do paciente.")
            appointment = parse_datetime(data.get("appointment", ""))
            if appointment is not None and timezone.is_naive(appointment):
                appointment = timezone.make_aware(appointment)
            works = _parse_works(data.get("works_json"), nature)
            common = dict(dentist=dentist, patient_ref=data.get("patient", ""), sex=data.get("sex"), age=age, appointment=appointment, works=works)
            if order is None:
                created = services.create_order(
                    user, client=client, note=data.get("note", ""), files=request.FILES.getlist("files"),
                    file_category=data.get("file_category", ""), **common,
                )
                messages.success(request, "Trabalho criado com sucesso.")
                return redirect("work_detail", pk=created.pk)
            services.update_order(order, user, **common)
            messages.success(request, "Trabalho atualizado.")
            return redirect("work_detail", pk=order.pk)
        except ServiceError as error:
            errors.append(str(error))

    if posted:
        try:
            works_state = json.loads(data.get("works_json") or "[]")
        except ValueError:
            works_state = _initial_works(order)
        form = {
            "client": data.get("client", ""), "dentist": data.get("dentist", ""), "patient": data.get("patient", ""),
            "sex": data.get("sex", ""), "age": data.get("age", ""), "nature": data.get("nature", "digital"),
            "appointment": data.get("appointment", ""), "note": data.get("note", ""),
        }
    else:
        works_state = _initial_works(order)
        form = {
            "client": order.client_id if order else (clients[0].pk if clients else ""),
            "dentist": order.dentist_id if order and order.dentist_id else "",
            "patient": order.patient.reference if order else "",
            "sex": order.patient_sex if order else "",
            "age": order.patient_age if order else "",
            "nature": (order.works.first().nature if order and order.works.exists() else "digital"),
            "appointment": timezone.localtime(order.next_appointment).strftime("%Y-%m-%dT%H:%M") if order else "",
            "note": "",
        }

    return render(
        request,
        "trabalhos/work_form.html",
        {
            "order": order,
            "errors": errors,
            "form": form,
            "catalog": _form_catalog(clients),
            "works_state": works_state,
            "structure_locked": bool(order and order.is_accepted),
            "client_fixed": bool(order) or user.is_client,
            "clients": clients,
            "categories": FILE_CATEGORIES,
            "sexes": [("F", "Feminino"), ("M", "Masculino"), ("O", "Outro")],
            "teeth_upper": [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28],
            "teeth_lower": [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38],
        },
    )


# =================================================================== ficheiros



@login_required
def download_file(request, pk):
    """Descarrega um ficheiro, se o utilizador tiver acesso à encomenda e ao ficheiro."""
    wf = get_object_or_404(WorkFile.objects.select_related("order"), pk=pk)
    if not visible_orders(request.user, WorkOrder.objects.filter(pk=wf.order_id)).exists():
        raise Http404
    if not can_see_internal(request.user) and not wf.is_public:
        raise Http404
    return FileResponse(wf.file.open("rb"), as_attachment=True, filename=wf.original_name)
