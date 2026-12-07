from django.shortcuts import redirect
from django.utils import formats, timezone
from django_bridge.response import Response

from . import example_data

SESSION_COOKIE = "backoffice_user"


def login(request):
    return Response(request, "Login", {})


def page(request, view, data):
    """Abre uma página do BackOffice, só para quem fez login."""
    # O cookie é assinado pelo Django depois de a API aceitar o login
    email = request.get_signed_cookie(SESSION_COOKIE, default=None)
    if not email:
        return redirect("login")
    return Response(request, view, {"email": email, **data})


def dashboard(request):
    today = formats.date_format(timezone.localdate(), "d/m/Y")
    return page(request, "Dashboard", {"today": today, **example_data.dashboard_data()})


def trabalhos(request):
    return page(request, "Trabalhos", example_data.orders_data())


def clientes(request):
    return page(request, "Clientes", example_data.clients_data())


def funcoes(request):
    return page(request, "Funcoes", example_data.roles_data())


def catalogos(request):
    return page(request, "Catalogos", example_data.catalogs_data())


def logout(request):
    response = redirect("login")
    response.delete_cookie(SESSION_COOKIE)
    return response
