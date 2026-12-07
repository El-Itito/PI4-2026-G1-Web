from django.urls import path

from . import admin_pages, extras, views, writes

urlpatterns = [
    path("api/tokens", views.login_view, name="api_login"),
    path("api/logout", views.logout_view, name="api_logout"),
    path("api/me", views.me_view, name="api_me"),
    path("api/state", views.state_view, name="api_state"),
    # ações
    path("api/orders", writes.order_create, name="api_order_create"),
    path("api/orders/<int:pk>", writes.order_update, name="api_order_update"),
    path("api/orders/<int:pk>/accept", writes.order_accept, name="api_order_accept"),
    path("api/orders/<int:pk>/notes", writes.note_create, name="api_note_create"),
    path("api/notes/<int:pk>", writes.note_detail, name="api_note_detail"),
    path("api/works/<int:pk>/assume", writes.work_assume, name="api_work_assume"),
    path("api/works/<int:pk>/complete", writes.work_complete, name="api_work_complete"),
    path("api/works/<int:pk>/resume", writes.work_resume, name="api_work_resume"),
    path("api/orders/<int:pk>/files", extras.file_upload, name="api_file_upload"),
    path("api/files/<int:pk>", extras.file_download, name="api_file_download"),
    path("api/works/<int:pk>/planned", extras.work_planned, name="api_work_planned"),
    path("api/team", extras.team, name="api_team"),
    path("api/catalogs", admin_pages.catalogs, name="api_catalogs"),
    path("api/access", admin_pages.access, name="api_access"),
    path("api/access/assign", admin_pages.access_assign, name="api_access_assign"),
    path("api/roles", admin_pages.role_save, name="api_role_save"),
    path("api/clients", writes.client_save, name="api_client_create"),
    path("api/clients/<int:pk>", writes.client_save, name="api_client_update"),
]
