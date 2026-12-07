from django.urls import path

from . import views

urlpatterns = [
    path("catalogos/", views.catalog, name="catalog"),
    path("catalogos/<str:tab>/novo/", views.catalog_form, name="catalog_create"),
    path("catalogos/<str:tab>/<int:pk>/editar/", views.catalog_form, name="catalog_edit"),
]
