"""Painel (visão geral), com variantes para administrador, colaborador e cliente."""

import datetime

from django.contrib.auth.decorators import login_required
from django.shortcuts import render
from django.utils import timezone

from apps.accounts.permissions import can_see_internal, visible_orders
from apps.mensagens.models import Message
from apps.trabalhos.models import HistoryEvent, Work, WorkOrder


PRIORITY_HOURS = 48


def _greeting(now):
    hour = timezone.localtime(now).hour
    return "Bom dia" if hour < 13 else "Boa tarde" if hour < 20 else "Boa noite"


@login_required
def dashboard(request):
    user = request.user
    now = timezone.now()
    orders = list(
        visible_orders(user, WorkOrder.objects.all())
        .select_related("client__user", "patient", "dentist__user")
        .prefetch_related("works__work_type", "works__stage_records__stage", "works__stage_records__worker")
    )
    completed = Work.Status.COMPLETED
    open_orders = [order for order in orders if order.status != completed]
    by_appointment = lambda order: order.next_appointment  # noqa: E731
    pending = sorted((order for order in orders if not order.is_accepted), key=by_appointment)
    soon = [o for o in open_orders if 0 <= (o.next_appointment - now).total_seconds() <= PRIORITY_HOURS * 3600]
    all_works = [(order, work) for order in orders for work in order.works.all()]
    mine = [(o, w) for o, w in all_works if w.status != completed and w.open_record and w.open_record.worker_id == user.pk]
    mine.sort(key=lambda pair: pair[0].next_appointment)
    available = [
        (o, w) for o, w in all_works
        if o.is_accepted and w.status == Work.Status.IN_PRODUCTION and w.open_record and w.open_record.worker_id is None
    ]
    month_start = timezone.localtime(now).replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    if user.is_client:
        recent_messages = (
            Message.objects.filter(order__in=orders, created_at__gte=now - datetime.timedelta(days=7))
            .exclude(author=user)
            .count()
        )
        metrics = [
            ("Trabalhos ativos", len(open_orders), "", "A acompanhar", False),
            ("A aguardar aprovação", len(pending), "", "Ainda não aceites", False),
            ("Prontos para entrega", len(orders) - len(open_orders), "", "Concluídos", True),
            ("Novas mensagens", recent_messages, "", "Nos últimos 7 dias", False),
        ]
    elif user.is_worker:
        metrics = [
            ("Disponíveis", len(available), "", "Para assumir", False),
            ("Atribuídos a mim", len(mine), "", "Em produção", False),
            ("Consultas próximas", len(soon), "", f"Nas próximas {PRIORITY_HOURS}h", True),
            (
                "Concluídos este mês",
                sum(1 for o in orders if o.finished_at and o.finished_at >= month_start),
                "",
                "Pelo laboratório",
                False,
            ),
        ]
    else:
        workers_active = {
            w.open_record.worker_id
            for _o, w in all_works
            if w.status == Work.Status.IN_PRODUCTION and w.open_record and w.open_record.worker_id
        }
        in_production = sum(1 for o in orders if o.status == Work.Status.IN_PRODUCTION)
        created_week = sum(1 for o in orders if o.created_at >= now - datetime.timedelta(days=7))
        metrics = [
            ("Trabalhos ativos", len(open_orders), "", f"{created_week} criados esta semana", False),
            ("Por aceitar", len(pending), "", "Requerem revisão" if pending else "Nada pendente", False),
            (
                "Em produção",
                len(workers_active),
                "colaborador" if len(workers_active) == 1 else "colaboradores",
                f"{in_production} {'trabalho' if in_production == 1 else 'trabalhos'} a decorrer",
                True,
            ),
            ("Consultas prioritárias", len(soon), "", f"Nas próximas {PRIORITY_HOURS}h", False),
        ]

    history = HistoryEvent.objects.filter(order__in=orders).select_related("actor", "order")
    if not can_see_internal(user):
        history = history.filter(is_public=True)
    history = history.order_by("-created_at", "-id")[:6]

    return render(
        request,
        "dashboard/dashboard.html",
        {
            "greeting": _greeting(now),
            "first_name": user.name.split()[0] if user.name else "",
            "metrics": metrics,
            "pending": pending[:3] if user.is_admin or user.is_superuser else [],
            "mine": mine,
            "available": available[:5] if user.is_worker else [],
            "watch": sorted(open_orders, key=by_appointment)[:3],
            "activity": history,
            "today": timezone.localdate(),
        },
    )
