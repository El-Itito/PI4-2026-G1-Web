from django.urls import path
from . import views,services

urlpatterns = [
    path("", views.login, name="login"),

    path("dashboard/", views.page("dashboard"), name="dashboard"),
    path("trabalhos/", views.page("orders"), name="trabalhos"),
    path("clientes/", views.page("clients"), name="clientes"),
    path("funcoes/", views.page("roles"), name="funcoes"),
    path("catalogos/", views.page("catalogues"), name="catalogos"),
    path("sair/", views.logout, name="logout"),

    path("api/login/", services.login, name="api_login"),
]