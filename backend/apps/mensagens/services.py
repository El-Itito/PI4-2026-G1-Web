"""Envio de mensagens."""

from apps.mensagens.models import Message, MessageFile
from apps.trabalhos.services import ServiceError, _require, upload_files


def send_message(order, user, content, attachments=()):
    _require(user, "comunicacao", "create", "Sem permissão para enviar mensagens.")
    if not (content or "").strip() and not attachments:
        raise ServiceError("Escreva uma mensagem.")
    message = Message.objects.create(order=order, author=user, content=(content or "").strip())
    for uploaded in attachments:
        files = upload_files(order, user, [uploaded], category="Mensagem", is_public=True, record_history=False)
        for file in files:
            MessageFile.objects.create(message=message, file=file)
    return message
