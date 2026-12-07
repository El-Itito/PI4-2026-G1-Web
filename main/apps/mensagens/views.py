"""Conversa entre o laboratório e o cliente, dentro de cada trabalho."""

from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_POST

from apps.mensagens import services as message_services
from apps.trabalhos.views import _get_order, _run


@login_required
@require_POST
def message_send(request, pk):
    order = _get_order(request, pk)
    return _run(
        request, order,
        lambda: message_services.send_message(order, request.user, request.POST.get("content", ""), request.FILES.getlist("files")),
        "Mensagem enviada.", "comunicacao",
    )
