"""Clientes e médicos dentistas."""

from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404, redirect, render

from apps.accounts.emails import send_invitation
from apps.accounts.models import Role, User
from apps.accounts.permissions import require_permission
from apps.clientes.models import Client, Dentist
from apps.trabalhos.models import Work


NIF_PREFIXES = ("1", "2", "3", "5", "6", "8", "9", "45", "70", "71", "72", "74", "75", "77", "78", "79", "90", "91", "98", "99")


def valid_nif(nif):
    nif = "".join(nif.split())
    if not (len(nif) == 9 and nif.isdigit()) or not nif.startswith(NIF_PREFIXES):
        return False
    total = sum(int(digit) * (9 - index) for index, digit in enumerate(nif[:8]))
    remainder = total % 11
    return (0 if remainder < 2 else 11 - remainder) == int(nif[8])


def _client_rows(clients):
    clients = clients.select_related("user").annotate(
        dentist_count=Count("dentists", distinct=True), order_count=Count("orders", distinct=True)
    )
    for client in clients:
        client.open_orders = sum(1 for order in client.orders.all() if order.status != Work.Status.COMPLETED)
    return clients


@login_required
def client_list(request):
    require_permission(request.user, "clientes", "view")
    query = request.GET.get("q", "").strip()
    client_type = request.GET.get("tipo", "")
    status = request.GET.get("estado", "")
    clients = Client.objects.prefetch_related("orders__works")
    if query:
        clients = clients.filter(Q(user__name__icontains=query) | Q(nif__icontains=query) | Q(user__email__icontains=query))
    if client_type:
        clients = clients.filter(client_type=client_type)
    if status:
        clients = clients.filter(user__account_status=status)
    rows = _client_rows(clients)
    pending = Client.objects.filter(user__account_status=User.AccountStatus.VERIFICATION).count()
    return render(
        request,
        "clientes/client_list.html",
        {
            "clients": rows,
            "total": Client.objects.count(),
            "pending": pending,
            "q": query,
            "tipo": client_type,
            "estado": status,
            "types": Client.ClientType.choices,
            "statuses": User.AccountStatus.choices,
        },
    )


@login_required
def client_detail(request, pk):
    require_permission(request.user, "clientes", "view")
    client = get_object_or_404(Client.objects.select_related("user"), pk=pk)
    orders = client.orders.select_related("patient").prefetch_related("works").order_by("-created_at")[:5]
    return render(request, "clientes/client_detail.html", {"client": client, "dentists": client.dentists.select_related("user"), "orders": orders})


def _client_form_context(client, data=None, errors=None):
    dentists = []
    if data is not None:
        ids = data.getlist("dentist_id")
        names = data.getlist("dentist_name")
        emails = data.getlist("dentist_email")
        phones = data.getlist("dentist_phone")
        dentists = [
            {"id": ids[i] if i < len(ids) else "", "name": names[i], "email": emails[i] if i < len(emails) else "", "phone": phones[i] if i < len(phones) else ""}
            for i in range(len(names))
        ]
    elif client:
        dentists = [
            {"id": d.pk, "name": d.user.name, "email": d.user.email, "phone": d.user.contact_info}
            for d in client.dentists.select_related("user")
        ]
    values = data if data is not None else None
    return {
        "client": client,
        "errors": errors or [],
        "dentists": dentists,
        "types": Client.ClientType.choices,
        "statuses": User.AccountStatus.choices,
        "v": {
            "name": values.get("name", "") if values else (client.user.name if client else ""),
            "type": values.get("client_type", "") if values else (client.client_type if client else Client.ClientType.CLINIC),
            "nif": values.get("nif", "") if values else (client.nif if client else ""),
            "email": values.get("email", "") if values else (client.user.email if client else ""),
            "phone": values.get("phone", "") if values else (client.user.contact_info if client else ""),
            "address": values.get("address", "") if values else (client.address if client else ""),
            "status": values.get("status", "") if values else (client.user.account_status if client else User.AccountStatus.VERIFICATION),
        },
    }


@login_required
def client_form(request, pk=None):
    user = request.user
    client = get_object_or_404(Client.objects.select_related("user"), pk=pk) if pk else None
    require_permission(user, "clientes", "edit" if client else "create")

    if request.method != "POST":
        return render(request, "clientes/client_form.html", _client_form_context(client))

    data = request.POST
    errors = []
    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    nif = "".join(data.get("nif", "").split())
    status = data.get("status", User.AccountStatus.VERIFICATION)
    password = data.get("password", "")
    if not name:
        errors.append("Indique o nome da entidade.")
    elif Client.objects.filter(user__name__iexact=name).exclude(pk=client.pk if client else None).exists():
        errors.append("Já existe um cliente com este nome.")
    if not valid_nif(nif):
        errors.append("O NIF não é válido.")
    elif Client.objects.filter(nif=nif).exclude(pk=client.pk if client else None).exists():
        errors.append("Já existe um cliente com este NIF.")
    if "@" not in email or "." not in email.rsplit("@", 1)[-1]:
        errors.append("Indique um email válido.")
    elif User.objects.filter(email__iexact=email).exclude(pk=client.user_id if client else None).exists():
        errors.append("Já existe um utilizador com este email.")
    if status not in dict(User.AccountStatus.choices):
        errors.append("Estado da conta inválido.")
    if password and len(password) < 8:
        errors.append("A palavra-passe inicial deve ter pelo menos 8 caracteres.")

    ids = data.getlist("dentist_id")
    dentist_names = data.getlist("dentist_name")
    dentist_emails = data.getlist("dentist_email")
    dentist_phones = data.getlist("dentist_phone")
    rows = []
    seen = set()
    for index, dentist_name in enumerate(dentist_names):
        d_name = dentist_name.strip()
        d_email = (dentist_emails[index] if index < len(dentist_emails) else "").strip().lower()
        d_phone = (dentist_phones[index] if index < len(dentist_phones) else "").strip()
        d_id = ids[index] if index < len(ids) else ""
        if not d_name:
            errors.append("Indique o nome de cada médico dentista.")
            continue
        if d_name.lower() in seen:
            errors.append(f"O médico {d_name} está repetido.")
        seen.add(d_name.lower())
        if not d_email or "@" not in d_email:
            errors.append(f"Indique um email válido para {d_name}.")
        else:
            clash = User.objects.filter(email__iexact=d_email)
            if d_id:
                clash = clash.exclude(dentist_profile__pk=d_id)
            if clash.exists() or d_email == email:
                errors.append(f"O email de {d_name} já está a ser usado.")
        rows.append((d_id, d_name, d_email, d_phone))

    if errors:
        return render(request, "clientes/client_form.html", _client_form_context(client, data, errors), status=400)

    with transaction.atomic():
        invited = []
        if client is None:
            account = User(email=email, name=name, account_type=User.AccountType.CLIENT, account_status=status)
            account.role = Role.objects.filter(name="Cliente").first()
            account.contact_info = data.get("phone", "").strip()
            if password:
                account.set_password(password)
            else:
                account.set_unusable_password()
            account.save()
            if not password:
                invited.append(account)
            client = Client.objects.create(user=account, client_type=data.get("client_type", "clinica"), nif=nif, address=data.get("address", "").strip())
            messages.success(request, "Cliente criado com sucesso.")
        else:
            account = client.user
            account.name, account.email, account.account_status = name, email, status
            account.contact_info = data.get("phone", "").strip()
            account.save()
            client.client_type = data.get("client_type", client.client_type)
            client.nif = nif
            client.address = data.get("address", "").strip()
            client.save()
            messages.success(request, "Cliente atualizado.")

        keep = []
        for d_id, d_name, d_email, d_phone in rows:
            dentist = Dentist.objects.filter(pk=d_id).select_related("user").first() if d_id else None
            if dentist is None:
                d_user = User(email=d_email, name=d_name, contact_info=d_phone, account_type=User.AccountType.CLIENT, account_status=User.AccountStatus.ACTIVE)
                d_user.role = Role.objects.filter(name="Cliente").first()
                d_user.set_unusable_password()
                d_user.save()
                dentist = Dentist.objects.create(user=d_user)
                invited.append(d_user)
            else:
                dentist.user.name, dentist.user.email, dentist.user.contact_info = d_name, d_email, d_phone
                dentist.user.save()
            dentist.clients.add(client)
            keep.append(dentist.pk)
        for dentist in client.dentists.exclude(pk__in=keep):
            dentist.clients.remove(client)  # a conta do dentista mantém-se (pode servir outras clínicas)

    for invitee in invited:
        send_invitation(request, invitee)
    return redirect("client_detail", pk=client.pk)
