from django.urls import path

from . import views

urlpatterns = [
    path("funcoes/", views.role_list, name="role_list"),
    path("funcoes/atribuir/", views.role_assign, name="role_assign"),
    path("funcoes/utilizador/novo/", views.user_create, name="user_create"),
    path("funcoes/nova/", views.role_form, name="role_create"),
    path("funcoes/<int:pk>/", views.role_form, name="role_edit"),
]
