"""Converte os modelos do Django para o formato JSON que o frontend (React) usa."""

from apps.accounts.models import User
from apps.accounts.permissions import can_see_internal, visible_orders
from apps.clientes.models import Client
from apps.materiais.models import Color, Material
from apps.trabalhos.models import WorkOrder, WorkType

UNASSIGNED = "Não atribuído"
STATUS_LABEL = {"active": "Ativo", "verification": "Por verificar", "inactive": "Inativo"}
SEX_LABEL = {"F": "Feminino", "M": "Masculino", "O": "Outro"}


def iso(value):
    return value.isoformat() if value else None


def user_json(user):
    return {
        "userId": user.pk,
        "name": user.name,
        "email": user.email,
        "accountType": user.account_type,
        "accountStatus": user.account_status,
    }


def client_json(client):
    return {
        "id": f"CLI-{client.pk:03d}",
        "apiId": client.pk,
        "name": client.user.name,
        "type": "Cliente",
        "nif": client.nif,
        "email": client.user.email,
        "phone": client.user.contact_info,
        "address": client.address,
        "status": STATUS_LABEL.get(client.user.account_status, "Inativo"),
        "dentists": [
            {"id": f"D-{d.pk}", "name": d.user.name, "email": d.user.email, "phone": d.user.contact_info}
            for d in client.dentists.all()
        ],
    }


def work_json(work, letter_index, order_code):
    records = sorted(work.stage_records.all(), key=lambda r: r.pk)
    stage_dates, done = {}, []
    for record in records:
        dates = {}
        if record.started_at:
            dates["start"] = iso(record.started_at)
        if record.ended_at:
            dates["end"] = iso(record.ended_at)
            if record.stage.name not in done:
                done.append(record.stage.name)
        stage_dates[record.stage.name] = dates
    for planned in work.planned_stages.all():
        stage_dates.setdefault(planned.stage.name, {})["planned"] = iso(planned.date)
    open_record = work.open_record
    sequence = [index.stage.name for index in work.work_type.stage_indexes.all()]
    if work.is_finished:
        stage = "Finalizado"
    elif open_record:
        stage = open_record.stage.name
    else:
        stage = next((name for name in sequence if name not in done), sequence[0] if sequence else "Avaliação inicial")
    assignee = open_record.worker.name if open_record and open_record.worker else UNASSIGNED
    return {
        "id": f"{order_code}-{chr(65 + letter_index)}",
        "apiId": work.pk,
        "type": work.work_type.name,
        "sequence": sequence,
        "teeth": sorted(t.number for t in work.teeth.all()),
        "material": work.material.name,
        "color": work.color.name if work.color else "—",
        "status": work.get_status_display(),
        "stage": stage,
        "assignee": assignee,
        "done": done,
        "stageDates": stage_dates,
        "physicalMaterials": [
            {
                "id": f"MAT-{m.pk}",
                "description": m.description,
                "shippingDate": iso(m.shipping_date) or "",
                "additionalInformation": m.additional_information,
            }
            for m in work.physical_materials.all()
        ],
        "nature": work.get_nature_display(),
    }


def order_json(order, internal):
    works = sorted(order.works.all(), key=lambda w: w.pk)
    work_ids = {w.pk: f"{order.code}-{chr(65 + i)}" for i, w in enumerate(works)}
    notes = [
        {
            "id": f"N-{n.pk}",
            "apiId": n.pk,
            "author": n.author.name,
            "at": iso(n.created_at),
            "text": n.content,
            "visibility": "Cliente" if n.is_public else "Interno",
            "subWorkId": work_ids.get(n.work_id),
        }
        for n in order.notes.all()
        if internal or n.is_public
    ]
    files = [
        {
            "id": f"F-{f.pk}",
            "apiId": f.pk,
            "name": f.original_name,
            "size": f.size,
            "category": f.category or "Ficheiro",
            "visibility": "Cliente" if f.is_public else "Interno",
            "uploadedBy": f.uploaded_by.name,
            "at": iso(f.uploaded_at),
        }
        for f in order.files.all()
        if internal or f.is_public
    ]
    history = [
        {"id": f"H-{e.pk}", "at": iso(e.created_at), "actor": e.actor.name if e.actor else "Sistema", "text": e.text, "public": e.is_public}
        for e in order.history.all()
        if internal or e.is_public
    ]
    return {
        "id": order.code,
        "apiId": order.pk,
        "client": order.client.name,
        "dentist": order.dentist.user.name if order.dentist else "Não indicado",
        "patient": order.patient.reference,
        "patientSex": SEX_LABEL.get(order.patient_sex, "Outro"),
        "patientAge": order.patient_age,
        "nature": works[0].get_nature_display() if works else "Digital",
        "status": order.status_label,
        "createdAt": iso(order.created_at),
        "createdBy": order.created_by.name,
        "appointmentAt": iso(order.next_appointment),
        "acceptedAt": iso(order.accepted_at),
        "deadline": iso(order.deadline),
        "subWorks": [work_json(w, i, order.code) for i, w in enumerate(works)],
        "history": history,
        "notes": notes,
        "files": files,
    }


def build_state(user):
    internal = can_see_internal(user)
    orders_qs = (
        visible_orders(user, WorkOrder.objects.all())
        .select_related("client__user", "dentist__user", "patient", "created_by")
        .prefetch_related(
            "works__work_type__stage_indexes__stage",
            "works__material",
            "works__color",
            "works__teeth",
            "works__physical_materials",
            "works__stage_records__stage",
            "works__stage_records__worker",
            "works__planned_stages__stage",
            "notes__author",
            "files__uploaded_by",
            "history__actor",
        )
        .order_by("pk")
    )
    orders = [order_json(o, internal) for o in orders_qs]
    clients = [client_json(c) for c in Client.objects.select_related("user").prefetch_related("dentists__user")]
    if not internal:
        own = {o["client"] for o in orders}
        clients = [c for c in clients if c["name"] in own]
    activity = []
    for order in orders:
        for event in order["history"]:
            activity.append({"id": f"A-{event['id']}", "at": event["at"], "actor": event["actor"], "text": event["text"], "orderId": order["id"]})
    activity.sort(key=lambda a: a["at"] or "", reverse=True)
    catalogs = {
        "workTypes": list(WorkType.objects.values_list("name", flat=True)),
        "materials": list(Material.objects.values_list("name", flat=True)),
        "colors": list(Color.objects.values_list("name", flat=True)),
        "laboratoryUsers": list(
            User.objects.filter(account_type__in=["admin", "worker"], account_status="active").order_by("name").values_list("name", flat=True)
        )
        if internal
        else [],
    }
    return {"version": 3, "clients": clients, "orders": orders, "activity": activity[:30], "catalogs": catalogs}
