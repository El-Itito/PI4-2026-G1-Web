from django.urls import path

from . import views

urlpatterns = [
    path("trabalhos/", views.work_list, name="work_list"),
    path("trabalhos/novo/", views.work_form, name="work_create"),
    path("trabalhos/<int:pk>/", views.work_detail, name="work_detail"),
    path("trabalhos/<int:pk>/editar/", views.work_form, name="work_edit"),
    path("trabalhos/<int:pk>/aceitar/", views.work_accept, name="work_accept"),
    path("trabalhos/<int:pk>/<int:work_pk>/assumir/", views.work_assume, name="work_assume"),
    path("trabalhos/<int:pk>/<int:work_pk>/concluir/", views.work_complete, name="work_complete"),
    path("trabalhos/<int:pk>/<int:work_pk>/retomar/", views.work_resume, name="work_resume"),
    path("trabalhos/<int:pk>/notas/", views.note_create, name="note_create"),
    path("trabalhos/<int:pk>/notas/<int:note_pk>/editar/", views.note_edit, name="note_edit"),
    path("trabalhos/<int:pk>/notas/<int:note_pk>/eliminar/", views.note_delete, name="note_delete"),
    path("trabalhos/<int:pk>/ficheiros/", views.file_upload, name="file_upload"),
    path("ficheiros/<int:pk>/", views.download_file, name="file_download"),
]
