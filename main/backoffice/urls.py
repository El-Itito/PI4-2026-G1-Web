from django.urls import path
from . import views,services

urlpatterns = [
    path("", views.backoffice, name="backoffice"),
    path("login", views.login, name="login"),

    path("api/login/", services.login, name="api_login"),
    path("api/permissions/<str:user_id>/", services.permissions, name="api_permissions"),
]