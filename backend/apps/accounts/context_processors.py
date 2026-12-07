"""Variáveis disponíveis em todos os templates (menu lateral, perfil)."""

from django.urls import reverse


def navigation(request):
    user = request.user
    if not user.is_authenticated:
        return {}

    items = [("dashboard", "Visão geral", reverse("dashboard"), "overview")]
    items.append(("trabalhos", "Meus trabalhos" if user.is_client else "Trabalhos", reverse("work_list"), "work"))
    if user.can("clientes", "view") and not user.is_client:
        items.append(("clientes", "Clientes", reverse("client_list"), "clients"))
    if user.is_admin or user.is_superuser:
        items.append(("funcoes", "Funções", reverse("role_list"), "roles"))
    if user.can("catalogos", "view") and not user.is_client:
        items.append(("catalogos", "Catálogos", reverse("catalog"), "catalogs"))

    section = request.resolver_match.url_name.split("_")[0] if request.resolver_match else ""
    section = {"work": "trabalhos", "client": "clientes", "role": "funcoes", "catalog": "catalogos"}.get(section, section)
    return {"nav_items": items, "nav_section": section}
