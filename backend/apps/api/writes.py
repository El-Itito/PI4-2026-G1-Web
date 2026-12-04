"""Ações (criar, aceitar, etapas, notas, clientes) usadas pelo frontend.

Cada função recebe o JSON que o frontend já usa (nomes em vez de ids) e chama
as mesmas regras de negócio (`services`) das páginas do Django.
"""

import datetime
import json
from functools import wraps

from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.http import JsonResponse
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from apps.accounts.emails import send_invitation
from apps.accounts.models import Role, User
from apps.accounts.permissions import require_permission, visible_orders
from apps.clientes.models import Client, Dentist
from apps.clientes.views import valid_nif
from apps.etapas.models import Stage
from apps.materiais.models import Color, Material
from apps.trabalhos import services
from apps.trabalhos.models import Note, Work, WorkOrder, WorkType
from apps.trabalhos.services import ServiceError

SEX = {"Feminino": "F", "Masculino": "M", "Outro": "O"}
NATURE = {"Digital": Work.Nature.DIGITAL, "Físico": Work.Nature.PHYSICAL}
CLIENT_TYPE = {"Clínica": "clinica", "Consultório": "consultorio", "Dentista independente": "dentista", "Outra entidade": "outra"}
ACCOUNT_STATUS = {"Ativo": "active", "Inativo": "inactive", "Por verificar": "verification"}


def action(*methods):
    """Exige sessão, lê o JSON e converte erros de regras em respostas 4xx."""

    def decorator(view):
        @csrf_exempt
        @require_http_methods(list(methods))
        @wraps(view)
        def wrapper(request, *args, **kwargs):
            if not request.user.is_authenticated:
                return JsonResponse({"message": "A sessão terminou. Inicie sessão novamente."}, status=401)
            try:
                request.data = json.loads(request.body or b"{}")
            except ValueError:
                return JsonResponse({"message": "Pedido inválido."}, status=400)
            try:
                with transaction.atomic():
                    result = view(request, *args, **kwargs)
            except ServiceError as error:
                return JsonResponse({"message": str(error)}, status=400)
            except PermissionDenied:
                return JsonResponse({"message": "Não tem permissão para esta ação."}, status=403)
            return JsonResponse(result or {}, status=200)

        return wrapper

    return decorator


def _order(request, pk):
    order = visible_orders(request.user, WorkOrder.objects.all()).filter(pk=pk).first()
    if order is None:
        raise ServiceError("Trabalho não encontrado.")
    return order


def _by_name(model, name, label):
    obj = model.objects.filter(name__iexact=str(name or "").strip()).first()
    if obj is None:
        raise ServiceError(f"{label} «{name}» não existe no catálogo.")
    return obj


def _client_by_name(name):
    client = Client.objects.filter(user__name__iexact=str(name or "").strip()).first()
    if client is None:
        raise ServiceError("Indique o cliente.")
    return client


def _dentist(client, name):
    name = str(name or "").strip()
    return Dentist.objects.filter(user__name__iexact=name, clients=client).first() if name else None


def _parse_appointment(value):
    when = parse_datetime(str(value or ""))
    if when is None:
        date = parse_date(str(value or ""))
        when = datetime.datetime.combine(date, datetime.time(9, 0)) if date else None
    if when is not None and timezone.is_naive(when):
        when = timezone.make_aware(when)
    return when


def _works(order, items):
    """Converte os trabalhos do frontend para o formato dos serviços."""
    by_code = {f"{order.code}-{chr(65 + i)}": w.pk for i, w in enumerate(order.works.order_by("pk"))} if order else {}
    result = []
    for item in items or []:
        nature = NATURE.get(item.get("nature") or "", None)
        result.append(
            {
                "id": by_code.get(item.get("id")),
                "work_type": _by_name(WorkType, item.get("type"), "O tipo de trabalho"),
                "material": _by_name(Material, item.get("material"), "O material"),
                "color": Color.objects.filter(name__iexact=str(item.get("color") or "")).first(),
                "nature": nature,
                "teeth": [int(t) for t in item.get("teeth", [])],
                "physical": [
                    {
                        "description": str(p.get("description", "")),
                        "shipping_date": parse_date(str(p.get("shippingDate", ""))),
                        "additional_information": str(p.get("additionalInformation", "")),
                    }
                    for p in item.get("physicalMaterials", [])
                ],
            }
        )
    return result


def _order_fields(request, order=None):
    data = request.data
    nature = NATURE.get(data.get("nature"), Work.Nature.DIGITAL)
    works = _works(order, [{**w, "nature": data.get("nature")} for w in data.get("works", [])])
    for work in works:
        work["nature"] = nature
        if nature != Work.Nature.PHYSICAL:
            work["physical"] = []
    client = order.client if order else (
        request.user.client_profile if request.user.is_client and hasattr(request.user, "client_profile") else _client_by_name(data.get("client"))
    )
    return dict(
        client=client,
        dentist=_dentist(client, data.get("dentist")),
        patient_ref=str(data.get("patient", "")),
        sex=SEX.get(data.get("patientSex"), "O"),
        age=int(data.get("patientAge") or 0),
        appointment=_parse_appointment(data.get("appointment")),
        works=works,
    )


@action("POST")
def order_create(request):
    fields = _order_fields(request)
    client = fields.pop("client")
    order = services.create_order(request.user, client=client, note=str(request.data.get("note", "")), **fields)
    return {"id": order.code, "apiId": order.pk}


@action("PATCH")
def order_update(request, pk):
    order = _order(request, pk)
    fields = _order_fields(request, order)
    fields.pop("client")
    services.update_order(order, request.user, **fields)
    return {}


@action("POST")
def order_accept(request, pk):
    services.accept_order(_order(request, pk), request.user, services.parse_deadline(request.data.get("deadline")))
    return {}


def _work(request, pk):
    work = Work.objects.filter(pk=pk, order__in=visible_orders(request.user, WorkOrder.objects.all())).select_related("order").first()
    if work is None:
        raise ServiceError("Trabalho não encontrado.")
    return work


@action("POST")
def work_assume(request, pk):
    services.assume_stage(_work(request, pk), request.user, _by_name(Stage, request.data.get("stage"), "A etapa"))
    return {}


@action("POST")
def work_complete(request, pk):
    data = request.data
    kind = {"hold": "hold", "finish": "finish", "next": "next"}.get(data.get("kind"), "")
    assignee = None
    if data.get("assignee"):
        assignee = User.objects.filter(name__iexact=data["assignee"], account_type__in=["admin", "worker"]).first()
        if assignee is None:
            raise ServiceError("Colaborador inválido.")
    next_stage = _by_name(Stage, data.get("stage"), "A etapa") if kind == "next" else None
    services.complete_stage(
        _work(request, pk), request.user, kind, next_stage=next_stage, assignee=assignee,
        justification=str(data.get("justification", "")), note=str(data.get("note", "")),
    )
    return {}


@action("POST")
def work_resume(request, pk):
    services.resume_work(_work(request, pk), request.user)
    return {}


@action("POST")
def note_create(request, pk):
    order = _order(request, pk)
    work = order.works.filter(pk=request.data.get("workApiId")).first() if request.data.get("workApiId") else None
    services.add_note(order, request.user, request.data.get("text", ""), request.data.get("visibility") == "Cliente", work=work)
    return {}


@action("PATCH", "DELETE")
def note_detail(request, pk):
    note = Note.objects.filter(pk=pk, order__in=visible_orders(request.user, WorkOrder.objects.all())).first()
    if note is None:
        raise ServiceError("Nota não encontrada.")
    if request.method == "DELETE":
        services.delete_note(note, request.user)
    else:
        services.edit_note(note, request.user, request.data.get("text", ""), request.data.get("visibility") == "Cliente")
    return {}


def _client_rows(data, client_email):
    rows, seen = [], set()
    for item in data.get("dentists", []):
        name = str(item.get("name", "")).strip()
        email = str(item.get("email", "")).strip().lower()
        if not name:
            raise ServiceError("Indique o nome de cada médico dentista.")
        if name.lower() in seen:
            raise ServiceError(f"O médico {name} está repetido.")
        seen.add(name.lower())
        if not email or "@" not in email:
            raise ServiceError(f"Indique um email válido para {name}.")
        if email == client_email:
            raise ServiceError(f"O email de {name} já está a ser usado.")
        rows.append((name, email, str(item.get("phone", "")).strip()))
    return rows


@action("POST", "PATCH")
def client_save(request, pk=None):
    require_permission(request.user, "clientes", "edit" if pk else "create")
    data = request.data
    client = Client.objects.select_related("user").filter(pk=pk).first() if pk else None
    if pk and client is None:
        raise ServiceError("Cliente não encontrado.")
    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    nif = "".join(str(data.get("nif", "")).split())
    status = ACCOUNT_STATUS.get(data.get("status"), User.AccountStatus.VERIFICATION)
    own = client.pk if client else None
    if not name:
        raise ServiceError("Indique o nome da entidade.")
    if Client.objects.filter(user__name__iexact=name).exclude(pk=own).exists():
        raise ServiceError("Já existe um cliente com este nome.")
    if not valid_nif(nif):
        raise ServiceError("O NIF não é válido.")
    if Client.objects.filter(nif=nif).exclude(pk=own).exists():
        raise ServiceError("Já existe um cliente com este NIF.")
    if "@" not in email or "." not in email.rsplit("@", 1)[-1]:
        raise ServiceError("Indique um email válido.")
    if User.objects.filter(email__iexact=email).exclude(pk=client.user_id if client else None).exists():
        raise ServiceError("Já existe um utilizador com este email.")
    rows = _client_rows(data, email)
    phone, address = str(data.get("phone", "")).strip(), str(data.get("address", "")).strip()
    ctype = CLIENT_TYPE.get(data.get("type"), "clinica")

    if client is None:
        account = User(email=email, name=name, account_type=User.AccountType.CLIENT, account_status=status, contact_info=phone)
        account.role = Role.objects.filter(name="Cliente").first()
        account.set_unusable_password()  # o cliente define a palavra-passe pelo convite
        account.save()
        client = Client.objects.create(user=account, client_type=ctype, nif=nif, address=address)
    else:
        account = client.user
        account.name, account.email, account.account_status, account.contact_info = name, email, status, phone
        account.save()
        client.client_type, client.nif, client.address = ctype, nif, address
        client.save()

    invited = [] if account.has_usable_password() or pk else [account]
    keep = []
    for d_name, d_email, d_phone in rows:
        dentist = Dentist.objects.filter(user__email__iexact=d_email).select_related("user").first()
        if dentist is None:
            d_user = User(email=d_email, name=d_name, contact_info=d_phone, account_type=User.AccountType.CLIENT, account_status=User.AccountStatus.ACTIVE)
            d_user.role = Role.objects.filter(name="Cliente").first()
            d_user.set_unusable_password()
            d_user.save()
            dentist = Dentist.objects.create(user=d_user)
            invited.append(d_user)
        else:
            dentist.user.name, dentist.user.contact_info = d_name, d_phone
            dentist.user.save()
        dentist.clients.add(client)
        keep.append(dentist.pk)
    for dentist in client.dentists.exclude(pk__in=keep):
        dentist.clients.remove(client)
    for invitee in invited:
        send_invitation(request, invitee)
    return {"id": f"CLI-{client.pk:03d}", "apiId": client.pk}
