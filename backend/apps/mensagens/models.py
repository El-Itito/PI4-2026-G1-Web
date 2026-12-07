"""Mensagens entre o laboratório e o cliente, com ficheiros anexos."""

from django.conf import settings
from django.db import models
from django.utils import timezone


class Message(models.Model):
    order = models.ForeignKey("trabalhos.WorkOrder", on_delete=models.CASCADE, related_name="messages")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="messages")
    content = models.TextField("mensagem")
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        verbose_name = "mensagem"
        verbose_name_plural = "mensagens"
        ordering = ["created_at"]

    def __str__(self):
        return self.content[:40]


class MessageFile(models.Model):
    """Liga uma mensagem a um ficheiro da encomenda."""

    message = models.ForeignKey(Message, on_delete=models.CASCADE, related_name="attachments")
    file = models.ForeignKey("trabalhos.WorkFile", on_delete=models.CASCADE, related_name="message_links")
