from django.urls import path
from . import views,services

urlpatterns = [
    path("", views.backoffice, name="backoffice"),
    path("login", views.login, name="login"),

    path("api/login/", services.login, name="api_login"),
    path("api/permissions/<str:user_id>/", services.permissions, name="api_permissions"),
    path("api/clients/search/<str:name>/", services.search_clients, name="api_client_search"),
    path("api/clients/by-user-id/<str:user_id>/", services.client_by_user_id, name="api_client_by_user_id"),
    path("api/clients/create/", services.client_create, name="api_client_create"),
    path("api/clients/<str:client_id>/update/", services.client_update, name="api_client_update"),
    path("api/clients/", services.clients_list, name="api_clients"),
    path("api/catalogs/save/", services.catalog_save, name="api_catalog_save"),
    path("api/catalogs/", services.catalogs_list, name="api_catalogs"),
    path("api/notifications/<str:user_id>/", services.notifications, name="api_notifications"),
    path("api/me/<str:user_id>/", services.me, name="api_me"),
    path("api/dashboard/<str:user_id>/", services.dashboard_data, name="api_dashboard"),
    path("api/work-types/", services.work_types, name="api_work_types"),
    path("api/teeth/", services.teeth, name="api_teeth"),
    path("api/materials/", services.materials, name="api_materials"),
    path("api/colors/", services.colors, name="api_colors"),
]