"""Ficheiros, datas previstas, equipa e catálogos."""

from django.http import FileResponse, Http404, JsonResponse
from django.utils.dateparse import parse_date
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from apps.accounts.emails import send_invitation
from apps.accounts.models import Role, User
from apps.accounts.permissions import can_see_internal, require_permission, visible_orders
from apps.etapas.models import PlannedStage, Stage
from apps.materiais.models import Color, Material
from apps.trabalhos import services
from apps.trabalhos.models import WorkFile, WorkOrder
from apps.trabalhos.services import ServiceError

from .writes import _by_name, _order, _work, action


def _error(message, status):
    return JsonResponse({"message": message}, status=status)


@csrf_exempt
@require_POST
def file_upload(request, pk):
    """Recebe os ficheiros (multipart) de uma encomenda."""
    if not request.user.is_authenticated:
        return _error("A sessão terminou. Inicie sessão novamente.", 401)
    try:
        services.upload_files(
            _order(request, pk),
            request.user,
            request.FILES.getlist("files"),
            category=request.POST.get("category", ""),
            is_public=request.POST.get("visibility") == "Cliente",
        )
    except ServiceError as error:
        return _error(str(error), 400)
    return JsonResponse({})


@require_GET
def file_download(request, pk):
    if not request.user.is_authenticated:
        return _error("A sessão terminou. Inicie sessão novamente.", 401)
    item = WorkFile.objects.filter(pk=pk, order__in=visible_orders(request.user, WorkOrder.objects.all())).first()
    if item is None or (not item.is_public and not can_see_internal(request.user)) or not item.file:
        raise Http404
    return FileResponse(item.file.open("rb"), as_attachment=True, filename=item.original_name)


@action("POST")
def work_planned(request, pk):
    if not request.user.can("producao", "edit") or request.user.is_client:
        raise ServiceError("Sem permissão para planear etapas.")
    work = _work(request, pk)
    stage = _by_name(Stage, request.data.get("stage"), "A etapa")
    date = parse_date(str(request.data.get("date") or ""))
    if date:
        PlannedStage.objects.update_or_create(work=work, stage=stage, defaults={"date": date})
    else:
        PlannedStage.objects.filter(work=work, stage=stage).delete()
    return {}


def _need_admin(user):
    if not (user.is_admin or user.is_superuser):
        raise ServiceError("Só o administrador gere os colaboradores.")


@action("GET", "POST")
def team(request):
    _need_admin(request.user)
    roles = Role.objects.exclude(base_type="client")
    if request.method == "POST":
        name = str(request.data.get("name", "")).strip()
        email = str(request.data.get("email", "")).strip().lower()
        role = roles.filter(name__iexact=str(request.data.get("role", ""))).first()
        if not name:
            raise ServiceError("Indique o nome do utilizador.")
        if "@" not in email or "." not in email.rsplit("@", 1)[-1]:
            raise ServiceError("Indique um email válido.")
        if User.objects.filter(email__iexact=email).exists():
            raise ServiceError("Já existe um utilizador com este email.")
        if role is None:
            raise ServiceError("Escolha a função.")
        account = User(email=email, name=name, role=role, account_status="active", account_type=role.base_type)
        account.set_unusable_password()
        account.save()
        send_invitation(request, account)
    members = User.objects.filter(account_type__in=["admin", "worker"]).select_related("role").order_by("name")
    return {
        "members": [
            {"id": u.pk, "name": u.name, "email": u.email, "role": u.role.name if u.role else "—", "status": u.get_account_status_display()}
            for u in members
        ],
        "roles": [r.name for r in roles],
    }


CATALOGS = {"materiais": Material, "cores": Color}


@action("GET", "POST")
def catalogs(request):
    require_permission(request.user, "catalogos", "create" if request.method == "POST" else "view")
    if request.method == "POST":
        model = CATALOGS.get(request.data.get("kind"))
        name = str(request.data.get("name", "")).strip()
        if model is None or not name:
            raise ServiceError("O nome é obrigatório.")
        if model.objects.filter(name__iexact=name).exists():
            raise ServiceError("Já existe um registo com este nome.")
        model.objects.create(name=name, description=str(request.data.get("description", "")).strip())
    return {
        key: [{"id": item.pk, "name": item.name, "description": item.description} for item in model.objects.all()]
        for key, model in CATALOGS.items()
    }
