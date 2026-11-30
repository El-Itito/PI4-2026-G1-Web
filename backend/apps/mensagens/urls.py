from django.urls import path

from . import views

urlpatterns = [
    path("trabalhos/<int:pk>/mensagens/", views.message_send, name="message_send"),
]
