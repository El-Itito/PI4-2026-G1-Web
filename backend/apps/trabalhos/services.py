"""
Regras de negócio dos trabalhos.

Todas as alterações passam por aqui. As verificações de permissão e de dados são
feitas no servidor: o que a interface esconde ou desativa nunca é a única proteção.
"""

import datetime

from django.db import transaction
from django.utils import timezone

from apps.accounts.permissions import can_edit_note, can_edit_order, can_see_internal
from apps.etapas.models import Stage, StageRecord
from apps.trabalhos.models import (
    HistoryEvent,
    Note,
    Patient,
    PhysicalMaterial,
    Tooth,
    Work,
    WorkFile,
    WorkOrder,
    WorkTooth,
)


class ServiceError(Exception):
    """Erro de regra de negócio, com uma mensagem para mostrar ao utilizador."""


def log(order, actor, text, public=False, work=None):
    return HistoryEvent.objects.create(order=order, work=work, actor=actor, text=text, is_public=public)


def fmt_date(value):
    return value.strftime("%d/%m/%Y")


def stage_sequence(work):
    """Etapas sugeridas para o tipo do trabalho (por ordem)."""
    stages = list(work.work_type.stage_sequence)
    return stages or list(Stage.objects.order_by("id"))


def completed_stage_ids(work):
    return set(work.stage_records.filter(ended_at__isnull=False).values_list("stage_id", flat=True))


def _require(user, code, action, message="Não tem permissão para esta ação."):
    if not user.can(code, action):
        raise ServiceError(message)



# ============ aceitação do pedido



@transaction.atomic
def accept_order(order, user, deadline):
    """Só o administrador aceita, e tem de definir o prazo de execução."""
    if not (user.is_admin or user.is_superuser):
        raise ServiceError("Só o administrador pode aceitar trabalhos.")
    if order.is_accepted:
        raise ServiceError("Este trabalho já foi aceite.")
    if not deadline:
        raise ServiceError("Defina o prazo de execução para aceitar o trabalho.")
    if deadline < timezone.localdate():
        raise ServiceError("O prazo não pode estar no passado.")

    order.accepted_at = timezone.now()
    order.accepted_by = user
    order.deadline = deadline
    order.save(update_fields=["accepted_at", "accepted_by", "deadline"])

    for work in order.works.all():
        work.status = Work.Status.IN_PRODUCTION
        work.save(update_fields=["status"])
        first = stage_sequence(work)[0] if stage_sequence(work) else None
        if first and not work.stage_records.exists():
            StageRecord.objects.create(work=work, stage=first)  # disponível para assumir
    log(order, user, f"Trabalho aceite. Prazo definido: {fmt_date(deadline)}", public=True)



# ============ produção



@transaction.atomic
def assume_stage(work, user, stage):
    """Um colaborador assume o trabalho e indica a etapa que vai executar."""
    _require(user, "producao", "edit", "Sem permissão para assumir trabalhos.")
    if not work.order.is_accepted:
        raise ServiceError("O trabalho ainda não foi aceite.")
    if work.is_finished:
        raise ServiceError("Este trabalho já está concluído.")
    if work.status == Work.Status.ON_HOLD:
        raise ServiceError("O trabalho está em espera. Retome-o primeiro.")
    if stage.pk in completed_stage_ids(work):
        raise ServiceError("Escolha uma etapa que ainda não esteja concluída.")

    record = work.current_record
    if record and record.worker_id and record.worker_id != user.pk and not (user.is_admin or user.is_superuser):
        raise ServiceError(f"Este trabalho está atribuído a {record.worker.name}.")

    now = timezone.now()
    if record is None:
        record = StageRecord(work=work, stage=stage)
    record.stage = stage
    record.worker = user
    record.started_at = record.started_at or now
    record.save()
    work.status = Work.Status.IN_PRODUCTION
    work.save(update_fields=["status"])
    log(work.order, user, f"Assumiu a etapa {stage.name} de {work.work_type.name}", work=work)


@transaction.atomic
def complete_stage(work, user, outcome, next_stage=None, assignee=None, justification="", note=""):
    """
    Termina a etapa atual. `outcome`:
      - "next":   passa para outra etapa (opcionalmente já atribuída a um colaborador);
      - "finish": o trabalho fica concluído;
      - "hold":   fica em espera, com justificação obrigatória.
    """
    _require(user, "producao", "edit", "Sem permissão para executar etapas.")
    record = work.current_record
    if work.status != Work.Status.IN_PRODUCTION or record is None or record.worker_id is None:
        raise ServiceError("Só é possível concluir etapas de trabalhos em produção que já tenham responsável.")
    if record.worker_id != user.pk and not (user.is_admin or user.is_superuser):
        raise ServiceError("Só o responsável pode concluir esta etapa.")

    now = timezone.now()
    order = work.order

    if outcome == "hold":
        justification = (justification or "").strip()
        if not justification:
            raise ServiceError("Indique a justificação para colocar o trabalho em espera.")
        work.status = Work.Status.ON_HOLD
        work.save(update_fields=["status"])
        record.note = (record.note + "\n" if record.note else "") + f"Em espera: {justification}"
        record.save(update_fields=["note"])
        log(order, user, f"Colocou {work.work_type.name} em espera na etapa {record.stage.name}: {justification}", work=work)
    elif outcome == "finish":
        record.ended_at = now
        record.save(update_fields=["ended_at"])
        work.status = Work.Status.COMPLETED
        work.save(update_fields=["status"])
        log(order, user, f"Concluiu {record.stage.name} e finalizou {work.work_type.name}", work=work)
        if order.compute_status() == Work.Status.COMPLETED:
            order.finished_at = now
            order.save(update_fields=["finished_at"])
            log(order, user, "Trabalho concluído", public=True)
    elif outcome == "next":
        if next_stage is None or next_stage.pk == record.stage_id or next_stage.pk in completed_stage_ids(work):
            raise ServiceError("Escolha a próxima etapa.")
        if assignee is not None and not (assignee.is_worker or assignee.is_admin or assignee.is_superuser):
            raise ServiceError("O responsável tem de ser um colaborador do laboratório.")
        record.ended_at = now
        record.save(update_fields=["ended_at"])
        StageRecord.objects.create(
            work=work, stage=next_stage, worker=assignee, started_at=now if assignee else None
        )
        who = assignee.name if assignee else "Não atribuído"
        log(order, user, f"Concluiu {record.stage.name}. Próxima etapa: {next_stage.name} ({who})", work=work)
    else:
        raise ServiceError("Escolha o que acontece a seguir.")

    if (note or "").strip():
        Note.objects.create(order=order, work=work, author=user, content=note.strip(), is_public=False)


@transaction.atomic
def resume_work(work, user):
    _require(user, "producao", "edit", "Sem permissão para retomar trabalhos.")
    if work.status != Work.Status.ON_HOLD:
        raise ServiceError("Este trabalho não está em espera.")
    record = work.current_record
    if record and record.worker_id and record.worker_id != user.pk and not (user.is_admin or user.is_superuser):
        raise ServiceError("Só o responsável pode retomar este trabalho.")
    work.status = Work.Status.IN_PRODUCTION
    work.save(update_fields=["status"])
    log(work.order, user, f"Retomou {work.work_type.name} na etapa {record.stage.name if record else '—'}", work=work)



# ============ criar e editar



def _clean_works(items):
    if not items:
        raise ServiceError("Adicione pelo menos um trabalho.")
    for number, item in enumerate(items, start=1):
        label = chr(64 + number)
        if not item.get("teeth"):
            raise ServiceError(f"Selecione pelo menos um dente no trabalho {label}.")
        for material in item.get("physical", []):
            if not material.get("description", "").strip() or not material.get("shipping_date"):
                raise ServiceError(f"Preencha a descrição e a data de envio dos materiais físicos do trabalho {label}.")


def _save_teeth(work, numbers):
    teeth = list(Tooth.objects.filter(number__in=numbers))
    if len(teeth) != len(set(numbers)):
        raise ServiceError("Há dentes inválidos na seleção.")
    WorkTooth.objects.filter(work=work).exclude(tooth__in=teeth).delete()
    for tooth in teeth:
        WorkTooth.objects.get_or_create(work=work, tooth=tooth)


def _save_physical(work, items):
    work.physical_materials.all().delete()
    for item in items:
        PhysicalMaterial.objects.create(
            work=work,
            description=item["description"].strip(),
            shipping_date=item["shipping_date"],
            additional_information=item.get("additional_information", "").strip(),
        )


@transaction.atomic
def create_order(user, *, client, dentist, patient_ref, sex, age, appointment, works, note="", files=(), file_category=""):
    _require(user, "trabalhos", "create", "Sem permissão para criar trabalhos.")
    if not patient_ref.strip():
        raise ServiceError("Indique o paciente.")
    if appointment is None:
        raise ServiceError("Indique a data da próxima consulta.")
    _clean_works(works)

    order = WorkOrder.objects.create(
        client=client,
        dentist=dentist,
        patient=Patient.objects.create(reference=patient_ref.strip()),
        patient_sex=sex,
        patient_age=age,
        next_appointment=appointment,
        created_by=user,
    )
    for item in works:
        work = Work.objects.create(
            order=order,
            work_type=item["work_type"],
            material=item["material"],
            color=item.get("color"),
            nature=item["nature"],
        )
        _save_teeth(work, item["teeth"])
        _save_physical(work, item.get("physical", []))
    log(order, user, "Trabalho criado", public=True)

    if note.strip():
        Note.objects.create(order=order, author=user, content=note.strip(), is_public=True)
    upload_files(order, user, files, category=file_category, is_public=True, record_history=False)
    return order


@transaction.atomic
def update_order(order, user, *, dentist, patient_ref, sex, age, appointment, works):
    if not can_edit_order(user, order):
        raise ServiceError("Sem permissão para editar este trabalho.")
    if not patient_ref.strip():
        raise ServiceError("Indique o paciente.")
    if appointment is None:
        raise ServiceError("Indique a data da próxima consulta.")
    _clean_works(works)

    order.dentist = dentist
    order.patient_sex = sex
    order.patient_age = age
    order.next_appointment = appointment
    order.save(update_fields=["dentist", "patient_sex", "patient_age", "next_appointment"])
    order.patient.reference = patient_ref.strip()
    order.patient.save(update_fields=["reference"])

    existing = {work.pk: work for work in order.works.all()}
    structural = not order.is_accepted  # depois de aceite, o tipo e o nº de trabalhos ficam bloqueados
    kept = set()
    for item in works:
        work = existing.get(item.get("id"))
        if work is None:
            if not structural:
                continue
            work = Work(order=order)
        if structural:
            work.work_type = item["work_type"]
            work.nature = item["nature"]
        work.material = item["material"]
        work.color = item.get("color")
        work.save()
        kept.add(work.pk)
        _save_teeth(work, item["teeth"])
        _save_physical(work, item.get("physical", []))
    if structural:
        order.works.exclude(pk__in=kept).delete()
    log(order, user, "Dados do trabalho editados")



# ============ notas e ficheiros



def add_note(order, user, content, is_public, work=None):
    _require(user, "notas_internas", "create", "Sem permissão para criar notas.")
    if not (content or "").strip():
        raise ServiceError("Escreva o texto da nota.")
    note = Note.objects.create(order=order, work=work, author=user, content=content.strip(), is_public=bool(is_public))
    log(order, user, "Adicionou uma nota partilhada com o cliente" if is_public else "Adicionou uma nota interna")
    return note


def edit_note(note, user, content, is_public):
    if not can_edit_note(user, note):
        raise ServiceError("Só pode editar as suas próprias notas.")
    if not (content or "").strip():
        raise ServiceError("Escreva o texto da nota.")
    note.content = content.strip()
    note.is_public = bool(is_public)
    note.edited_at = timezone.now()
    note.save(update_fields=["content", "is_public", "edited_at"])
    log(note.order, user, "Editou uma nota")


def delete_note(note, user):
    if not can_edit_note(user, note):
        raise ServiceError("Só pode eliminar as suas próprias notas.")
    order = note.order
    note.delete()
    log(order, user, "Eliminou uma nota")


def upload_files(order, user, files, *, category="", is_public=False, work=None, record_history=True):
    from django.conf import settings

    files = [f for f in files if f]
    if not files:
        return []
    if not (user.can("trabalhos", "create") or user.can("notas_internas", "create")):
        raise ServiceError("Sem permissão para carregar ficheiros.")
    if not can_see_internal(user):
        is_public = True  # um cliente só pode partilhar com o laboratório
    created = []
    for uploaded in files:
        if uploaded.size > settings.MAX_UPLOAD_BYTES:
            raise ServiceError(f"O ficheiro {uploaded.name} excede o limite de 100 MB.")
        created.append(
            WorkFile.objects.create(
                order=order,
                work=work,
                uploaded_by=user,
                file=uploaded,
                original_name=uploaded.name,
                category=category,
                size=uploaded.size,
                is_public=bool(is_public),
            )
        )
    if record_history:
        log(order, user, f"Adicionou {'1 ficheiro' if len(created) == 1 else f'{len(created)} ficheiros'}")
    return created




def parse_deadline(value):
    try:
        return datetime.date.fromisoformat(value)
    except (TypeError, ValueError):
        return None
