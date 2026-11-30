"""Filtros usados nos templates."""

from django import template
from django.utils import timezone

from apps.trabalhos.models import Work

register = template.Library()

MONTHS = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."]

STATUS_SLUG = {
    Work.Status.PENDING: "por-aprovar",
    Work.Status.IN_PRODUCTION: "em-produção",
    Work.Status.ON_HOLD: "em-espera",
    Work.Status.COMPLETED: "concluído",
}


@register.filter
def status_slug(value):
    return STATUS_SLUG.get(value, "por-aprovar")


@register.filter
def appointment(value):
    """'Hoje · 15:00', 'Amanhã · 09:00' ou '10 nov. · 11:00'."""
    if not value:
        return "—"
    value = timezone.localtime(value)
    today = timezone.localdate()
    time = value.strftime("%H:%M")
    if value.date() == today:
        return f"Hoje · {time}"
    if (value.date() - today).days == 1:
        return f"Amanhã · {time}"
    return f"{value.day} {MONTHS[value.month - 1]} · {time}"


@register.filter
def short_datetime(value):
    if not value:
        return "—"
    value = timezone.localtime(value)
    return f"{value.day} {MONTHS[value.month - 1]} · {value.strftime('%H:%M')}"


@register.filter
def since(value):
    """'Há 18 minutos'."""
    if not value:
        return ""
    minutes = max(1, int((timezone.now() - value).total_seconds() // 60))
    if minutes < 60:
        return f"Há {minutes} {'minuto' if minutes == 1 else 'minutos'}"
    hours = round(minutes / 60)
    if hours < 24:
        return f"Há {hours} {'hora' if hours == 1 else 'horas'}"
    days = round(hours / 24)
    return f"Há {days} {'dia' if days == 1 else 'dias'}"


@register.filter
def filesize(value):
    value = int(value or 0)
    if value >= 1_000_000:
        return f"{value / 1_000_000:.1f} MB".replace(".", ",")
    return f"{max(1, round(value / 1000))} KB"


@register.filter
def extension(value):
    return str(value).rsplit(".", 1)[-1].upper()[:4] if "." in str(value) else "FILE"


@register.filter
def get_item(mapping, key):
    return mapping.get(key)


@register.filter
def join_teeth(numbers):
    return ", ".join(str(n) for n in numbers) or "—"


@register.simple_tag
def simple_status(order_or_work, is_client):
    """Para o cliente o estado é simplificado: Em curso ou Concluído."""
    status = order_or_work.status
    if is_client:
        return ("concluído", "Concluído") if status == Work.Status.COMPLETED else ("em-produção", "Em curso")
    return STATUS_SLUG.get(status, "por-aprovar"), Work.Status(status).label


@register.filter
def lower_first(value):
    value = str(value or "")
    return value[:1].lower() + value[1:]
