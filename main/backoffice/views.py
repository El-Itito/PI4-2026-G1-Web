from django.shortcuts import redirect
from django_bridge.response import Response

SESSION_COOKIE = "backoffice_user"


def login(request):
    return Response(request, "Login", {})


def page(initial_view):
    """Cria a view de uma página do BackOffice, só para quem fez login."""

    def view(request):
        # O cookie é assinado pelo Django depois de a API aceitar o login
        if not request.get_signed_cookie(SESSION_COOKIE, default=None):
            return redirect("login")
        return Response(request, "BackOffice", {"initialView": initial_view})

    return view


def logout(request):
    response = redirect("login")
    response.delete_cookie(SESSION_COOKIE)
    return response
