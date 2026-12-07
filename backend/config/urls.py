from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("", include("apps.api.urls")),
    path("", include("apps.accounts.urls")),
    path("", include("apps.dashboard.urls")),
    path("", include("apps.trabalhos.urls")),
    path("", include("apps.mensagens.urls")),
    path("", include("apps.clientes.urls")),
    path("", include("apps.colaboradores.urls")),
    path("", include("apps.materiais.urls")),
]
