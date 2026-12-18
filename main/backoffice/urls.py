from django.urls import path
from . import views, services

urlpatterns = [
    path("", views.backoffice, name="backoffice"),
    path("login", views.login, name="login"),
    path("api/login/", services.login, name="api_login"),
    path(
        "api/permissions/<str:user_id>/", services.permissions, name="api_permissions"
    ),
    path(
        "api/clients/search/<str:name>/",
        services.search_clients,
        name="api_client_search",
    ),
    path(
        "api/clients/by-user-id/<str:user_id>/",
        services.client_by_user_id,
        name="api_client_by_user_id",
    ),
    path("api/work-types/", services.work_types, name="api_work_types"),
    path("api/teeth/", services.teeth, name="api_teeth"),
    path("api/materials/", services.materials, name="api_materials"),
    path("api/colors/", services.colors, name="api_colors"),
    path("api/work-orders/", services.create_work_order, name="api_create_work_order"),
    path(
        "api/work-orders/<str:work_order_id>/",
        services.work_order_detail,
        name="api_work_order_detail",
    ),
    path("api/works/", services.create_work, name="api_create_work"),
    path("api/orders/", services.orders, name="api_orders"),
]