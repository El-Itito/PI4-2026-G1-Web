from django.urls import path

from . import views

urlpatterns = [
    path("clientes/", views.client_list, name="client_list"),
    path("clientes/novo/", views.client_form, name="client_create"),
    path("clientes/<int:pk>/", views.client_detail, name="client_detail"),
    path("clientes/<int:pk>/editar/", views.client_form, name="client_edit"),
]
