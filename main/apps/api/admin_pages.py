"""Páginas "Funções" e "Catálogos" do frontend."""

from django.db.models import Count

from apps.accounts.models import Permission, Role, RolePermission, User
from apps.accounts.permissions import require_permission
from apps.etapas.models import Stage, StageIndex
from apps.materiais.models import Color, Material
from apps.trabalhos.models import WorkType
from apps.trabalhos.services import ServiceError

from .writes import action

CATALOGS = {"Tipos de trabalho": WorkType, "Etapas": Stage, "Materiais": Material, "Cores": Color}


def _need_admin(user):
    if not (user.is_admin or user.is_superuser):
        raise ServiceError("Só o administrador gere os acessos.")


def _context(user):
    if user.account_type != "client":
        return "Laboratório"
    client = getattr(user, "client_profile", None)
    if client:
        return client.get_client_type_display()
    dentist = getattr(user, "dentist_profile", None)
    first = dentist.clients.first() if dentist else None
    return first.name if first else "Cliente"


def _access():
    permissions = list(Permission.objects.order_by("pk"))
    roles = []
    for role in Role.objects.annotate(total=Count("users")).prefetch_related("permissions").order_by("pk"):
        links = {link.permission_id: link for link in role.permissions.all()}
        full = role.protected
        roles.append(
            {
                "id": role.pk,
                "name": role.name,
                "description": role.description,
                "protected": role.protected,
                "users": role.total,
                "permissions": {
                    p.name: {
                        "create": full or bool(p.pk in links and links[p.pk].can_create),
                        "view": full or bool(p.pk in links and links[p.pk].can_view),
                        "modify": full or bool(p.pk in links and links[p.pk].can_edit),
                    }
                    for p in permissions
                },
            }
        )
    users = [
        {
            "id": u.pk,
            "name": u.name,
            "email": u.email,
            "type": "Cliente" if u.account_type == "client" else "Colaborador",
            "context": _context(u),
            "role": u.role.name if u.role else "",
            "status": u.get_account_status_display(),
            "initials": u.initials,
        }
        for u in User.objects.select_related("role").order_by("account_type", "name")
    ]
    return {"roles": roles, "users": users, "resources": [[p.name, p.description] for p in permissions]}


@action("GET")
def access(request):
    _need_admin(request.user)
    return _access()


@action("POST")
def access_assign(request):
    _need_admin(request.user)
    roles = {role.name: role for role in Role.objects.all()}
    for user_id, role_name in (request.data.get("changes") or {}).items():
        user = User.objects.filter(pk=user_id).first()
        if user is None or role_name not in roles:
            raise ServiceError("Utilizador ou função inválidos.")
        if user.pk == request.user.pk:
            raise ServiceError("Não pode alterar a sua própria função.")
        user.role = roles[role_name]
        user.save(update_fields=["role"])
    return _access()


@action("POST")
def role_save(request):
    _need_admin(request.user)
    data = request.data
    role = Role.objects.filter(pk=data.get("id")).first() if data.get("id") else None
    if role and role.protected:
        raise ServiceError("A função Administrador é protegida e não pode ser alterada.")
    name = str(data.get("name", "")).strip()
    if not name:
        raise ServiceError("Indique um nome para a função.")
    if Role.objects.filter(name__iexact=name).exclude(pk=role.pk if role else None).exists():
        raise ServiceError("Já existe uma função com este nome.")
    if role is None:
        base = Role.objects.filter(name=data.get("base")).first()
        role = Role(base_type="client" if base and base.base_type == "client" else "worker")
    role.name = name
    role.description = str(data.get("description", "")).strip()
    role.save()
    chosen = data.get("permissions") or {}
    for permission in Permission.objects.all():
        flags = chosen.get(permission.name) or {}
        create, modify = bool(flags.get("create")), bool(flags.get("modify"))
        RolePermission.objects.update_or_create(
            role=role,
            permission=permission,
            defaults={"can_create": create, "can_edit": modify, "can_view": bool(flags.get("view")) or create or modify},
        )
    return _access()


def _catalogs():
    result = {}
    for title, model in CATALOGS.items():
        rows = []
        for item in model.objects.all():
            row = {"id": item.pk, "name": item.name, "description": item.description}
            if model is WorkType:
                row["stages"] = [i.stage.name for i in item.stage_indexes.select_related("stage").order_by("position")]
            rows.append(row)
        result[title] = rows
    return result


@action("GET", "POST")
def catalogs(request):
    data = request.data
    if request.method == "GET":
        require_permission(request.user, "catalogos", "view")
        return _catalogs()
    require_permission(request.user, "catalogos", "edit" if data.get("id") else "create")
    title = data.get("catalogue")
    model = CATALOGS.get(title)
    if model is None:
        raise ServiceError("Catálogo desconhecido.")
    item = model.objects.filter(pk=data.get("id")).first() if data.get("id") else model()
    if item is None:
        raise ServiceError("Registo não encontrado.")
    name = str(data.get("name", "")).strip()
    description = str(data.get("description", "")).strip()
    if not name:
        raise ServiceError("O nome é obrigatório.")
    if model.objects.filter(name__iexact=name).exclude(pk=item.pk).exists():
        raise ServiceError("Já existe um registo com este nome.")
    if model is Stage and not description:
        raise ServiceError("A descrição é obrigatória.")
    stages = []
    if model is WorkType:
        by_name = {s.name: s for s in Stage.objects.all()}
        stages = [by_name[n] for n in data.get("stages") or [] if n in by_name]
        if not stages:
            raise ServiceError("Adicione pelo menos uma etapa de produção.")
    item.name, item.description = name, description
    item.save()
    if model is WorkType:
        item.stage_indexes.exclude(stage__in=stages).delete()
        for position, stage in enumerate(stages):
            StageIndex.objects.update_or_create(work_type=item, stage=stage, defaults={"position": position})
    return _catalogs()
