import json

from django.contrib.auth import authenticate, login, logout
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from .serializers import build_state, user_json


def _unauthorized():
    return JsonResponse({"message": "A sessão terminou. Inicie sessão novamente."}, status=401)


@csrf_exempt
@require_POST
def login_view(request):
    try:
        data = json.loads(request.body or b"{}")
    except ValueError:
        return JsonResponse({"message": "Pedido inválido."}, status=400)
    user = authenticate(request, username=str(data.get("email", "")).strip().lower(), password=data.get("password", ""))
    if user is None:
        return JsonResponse({"message": "Email ou palavra-passe incorretos."}, status=401)
    login(request, user)
    return JsonResponse({"user": user_json(user)})


@csrf_exempt
@require_POST
def logout_view(request):
    logout(request)
    return JsonResponse({}, status=200)


@require_GET
def me_view(request):
    if not request.user.is_authenticated:
        return _unauthorized()
    return JsonResponse(user_json(request.user))


@require_GET
def state_view(request):
    if not request.user.is_authenticated:
        return _unauthorized()
    return JsonResponse(build_state(request.user))
