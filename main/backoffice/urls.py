from django.urls import path
from . import views,services

urlpatterns = [
    path("", views.login, name="login"),
    path("main/", views.backoffice, name="backoffice"),

    path("api/login/", services.login, name="api_login"),
]