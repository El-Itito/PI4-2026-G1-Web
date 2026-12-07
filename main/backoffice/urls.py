from django.urls import path
from . import views,services

urlpatterns = [
    path("", views.login, name="login"),

    path("dashboard/", views.dashboard, name="dashboard"),
    path("trabalhos/", views.trabalhos, name="trabalhos"),
    path("clientes/", views.clientes, name="clientes"),
    path("funcoes/", views.funcoes, name="funcoes"),
    path("catalogos/", views.catalogos, name="catalogos"),
    path("sair/", views.logout, name="logout"),

    path("api/login/", services.login, name="api_login"),
]