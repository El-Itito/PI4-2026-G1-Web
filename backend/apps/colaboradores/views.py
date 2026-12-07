"""Utilizadores do laboratório, funções e matriz de permissões."""

from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.core.exceptions import PermissionDenied
from django.db import transaction
from django.db.models import Count, Q
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.views.decorators.http import require_POST

from apps.accounts.emails import send_invitation
from apps.accounts.models import Permission, Role, RolePermission, User


def _need_admin(user):
    if not (user.is_admin or user.is_superuser):
        raise PermissionDenied


@login_required
def role_list(request):
    _need_admin(request.user)
    tab = request.GET.get("tab", "utilizadores")
    users = User.objects.select_related("role").order_by("name")
    query = request.GET.get("q", "").strip()
    if query:
        users = users.filter(Q(name__icontains=query) | Q(email__icontains=query))
    type_filter = request.GET.get("tipo", "")
    if type_filter:
        users = users.filter(account_type=type_filter)
    roles = list(Role.objects.annotate(user_count=Count("users")).prefetch_related("permissions"))
    for role in roles:
        role.view_count = sum(1 for p in role.permissions.all() if p.can_view)
        role.edit_count = sum(1 for p in role.permissions.all() if p.can_edit)
    return render(
        request,
        "colaboradores/role_list.html",
        {"tab": tab, "users": users, "roles": roles, "q": query, "tipo": type_filter, "account_types": User.AccountType.choices},
    )


@login_required
@require_POST
def role_assign(request):
    _need_admin(request.user)
    changed = 0
    roles = {str(role.pk): role for role in Role.objects.all()}
    for user in User.objects.exclude(pk=request.user.pk):
        value = request.POST.get(f"role_{user.pk}")
        if value in roles and user.role_id != roles[value].pk:
            user.role = roles[value]
            user.save(update_fields=["role"])
            changed += 1
    messages.success(request, "Alterações de acesso guardadas." if changed else "Não havia alterações a guardar.")
    return redirect(f"{reverse('role_list')}?tab=utilizadores")


@login_required
def user_create(request):
    _need_admin(request.user)
    roles = Role.objects.exclude(base_type="client")
    errors = []
    values = request.POST if request.method == "POST" else {}
    if request.method == "POST":
        name = values.get("name", "").strip()
        email = values.get("email", "").strip().lower()
        role = roles.filter(pk=values.get("role") or 0).first()
        password = values.get("password", "")
        if not name:
            errors.append("Indique o nome do utilizador.")
        if "@" not in email or "." not in email.rsplit("@", 1)[-1]:
            errors.append("Indique um email válido.")
        elif User.objects.filter(email__iexact=email).exists():
            errors.append("Já existe um utilizador com este email.")
        if role is None:
            errors.append("Escolha a função.")
        if password and len(password) < 8:
            errors.append("A palavra-passe deve ter pelo menos 8 caracteres.")
        if not errors:
            account = User(email=email, name=name, role=role, account_status=User.AccountStatus.ACTIVE, account_type=role.base_type)
            if password:
                account.set_password(password)
            else:
                account.set_unusable_password()
            account.save()
            if not password:
                send_invitation(request, account)
            messages.success(request, f"{name} foi adicionado como utilizador.")
            return redirect(f"{reverse('role_list')}?tab=utilizadores")
    return render(request, "colaboradores/user_form.html", {"roles": roles, "errors": errors, "v": values})


@login_required
def role_form(request, pk=None):
    _need_admin(request.user)
    role = get_object_or_404(Role, pk=pk) if pk else None
    protected = bool(role and role.protected)
    permissions = list(Permission.objects.all())
    current = {}
    if role:
        current = {link.permission_id: link for link in role.permissions.all()}
    errors = []

    if request.method == "POST" and not protected:
        name = request.POST.get("name", "").strip()
        if not name:
            errors.append("Indique um nome para a função.")
        elif Role.objects.filter(name__iexact=name).exclude(pk=role.pk if role else None).exists():
            errors.append("Já existe uma função com este nome.")
        if not errors:
            with transaction.atomic():
                role = role or Role()
                role.name = name
                role.description = request.POST.get("description", "").strip()
                role.base_type = request.POST.get("base_type", "worker")
                role.save()
                for permission in permissions:
                    flag = lambda action: request.POST.get(f"perm_{permission.code}_{action}") == "on"  # noqa: E731
                    can_edit, can_create = flag("edit"), flag("create")
                    can_view = flag("view") or can_edit or can_create  # criar/editar implica consultar
                    RolePermission.objects.update_or_create(
                        role=role, permission=permission,
                        defaults={"can_create": can_create, "can_view": can_view, "can_edit": can_edit},
                    )
            messages.success(request, "Permissões da função atualizadas." if pk else "Nova função criada.")
            return redirect(f"{reverse('role_list')}?tab=funcoes")

    rows = [
        {"permission": p, "create": current.get(p.pk) and current[p.pk].can_create, "view": current.get(p.pk) and current[p.pk].can_view, "edit": current.get(p.pk) and current[p.pk].can_edit}
        for p in permissions
    ]
    return render(
        request,
        "colaboradores/role_form.html",
        {"role": role, "rows": rows, "protected": protected, "errors": errors, "base_types": Role._meta.get_field("base_type").choices, "v": request.POST if request.method == "POST" else None},
    )
