"""Catálogos do laboratório: tipos de trabalho, etapas, materiais e cores."""

from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.db import transaction
from django.http import Http404
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse

from apps.accounts.permissions import require_permission
from apps.etapas.models import Stage, StageIndex
from apps.materiais.models import Color, Material
from apps.trabalhos.models import WorkType


CATALOGS = {
    "tipos": ("Tipos de trabalho", WorkType),
    "etapas": ("Etapas", Stage),
    "materiais": ("Materiais", Material),
    "cores": ("Cores", Color),
}


@login_required
def catalog(request):
    require_permission(request.user, "catalogos", "view")
    tab = request.GET.get("tab", "tipos")
    if tab not in CATALOGS:
        tab = "tipos"
    _title, model = CATALOGS[tab]
    items = model.objects.all()
    if tab == "tipos":
        items = items.prefetch_related("stage_indexes__stage")
    return render(request, "materiais/catalog.html", {"tab": tab, "tabs": [(k, v[0]) for k, v in CATALOGS.items()], "items": items, "can_edit": request.user.can("catalogos", "edit")})


@login_required
def catalog_form(request, tab, pk=None):
    if tab not in CATALOGS:
        raise Http404
    title, model = CATALOGS[tab]
    require_permission(request.user, "catalogos", "edit" if pk else "create")
    item = get_object_or_404(model, pk=pk) if pk else None
    errors = []
    stages = list(Stage.objects.all())
    positions = {}
    if tab == "tipos" and item:
        positions = {idx.stage_id: idx.position + 1 for idx in item.stage_indexes.all()}

    if request.method == "POST":
        name = request.POST.get("name", "").strip()
        description = request.POST.get("description", "").strip()
        if not name:
            errors.append("O nome é obrigatório.")
        elif model.objects.filter(name__iexact=name).exclude(pk=item.pk if item else None).exists():
            errors.append("Já existe um registo com este nome.")
        if tab == "etapas" and not description:
            errors.append("A descrição é obrigatória.")
        chosen = []
        if tab == "tipos":
            for stage in stages:
                if request.POST.get(f"stage_{stage.pk}") == "on":
                    try:
                        chosen.append((int(request.POST.get(f"pos_{stage.pk}") or 999), stage))
                    except ValueError:
                        chosen.append((999, stage))
            if not chosen:
                errors.append("Adicione pelo menos uma etapa de produção.")
        if not errors:
            with transaction.atomic():
                item = item or model()
                item.name = name
                if hasattr(item, "description"):
                    item.description = description
                item.save()
                if tab == "tipos":
                    item.stage_indexes.exclude(stage__in=[s for _p, s in chosen]).delete()
                    for order, (_p, stage) in enumerate(sorted(chosen, key=lambda pair: pair[0])):
                        StageIndex.objects.update_or_create(work_type=item, stage=stage, defaults={"position": order})
            messages.success(request, f"{name} guardado.")
            return redirect(f"{reverse('catalog')}?tab={tab}")

    posted = request.method == "POST"
    rows = [
        {
            "stage": stage,
            "checked": (request.POST.get(f"stage_{stage.pk}") == "on") if posted else stage.pk in positions,
            "pos": request.POST.get(f"pos_{stage.pk}", "") if posted else positions.get(stage.pk, ""),
        }
        for stage in stages
    ]
    return render(
        request,
        "materiais/catalog_form.html",
        {"tab": tab, "title": title, "item": item, "errors": errors, "rows": rows, "v": request.POST if posted else None},
    )
