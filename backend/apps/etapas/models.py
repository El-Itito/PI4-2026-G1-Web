"""Etapas de produção, a sua ordem por tipo de trabalho e o registo de cada passagem."""

from django.conf import settings
from django.db import models
from django.utils import timezone


class Stage(models.Model):
    name = models.CharField("nome", max_length=80, unique=True)
    description = models.CharField("descrição", max_length=255, blank=True)

    class Meta:
        verbose_name = "etapa"
        verbose_name_plural = "etapas"
        ordering = ["id"]

    def __str__(self):
        return self.name


class StageIndex(models.Model):
    """Ordem sugerida das etapas de cada tipo de trabalho."""

    work_type = models.ForeignKey("trabalhos.WorkType", on_delete=models.CASCADE, related_name="stage_indexes")
    stage = models.ForeignKey(Stage, on_delete=models.CASCADE, related_name="indexes")
    position = models.PositiveSmallIntegerField("posição", default=0)

    class Meta:
        verbose_name = "etapa do tipo de trabalho"
        verbose_name_plural = "etapas dos tipos de trabalho"
        unique_together = [("work_type", "stage")]
        ordering = ["work_type", "position"]

    def __str__(self):
        return f"{self.work_type} · {self.position + 1}. {self.stage}"


class StageRecord(models.Model):
    """
    Uma passagem de um trabalho por uma etapa.

    Sem responsável: a etapa está disponível para ser assumida. Com responsável e
    início: está em curso. Com fim: está concluída.
    """

    work = models.ForeignKey("trabalhos.Work", on_delete=models.CASCADE, related_name="stage_records")
    stage = models.ForeignKey(Stage, on_delete=models.PROTECT, related_name="records")
    worker = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="stage_records")
    created_at = models.DateTimeField(default=timezone.now)
    started_at = models.DateTimeField("início", null=True, blank=True)
    ended_at = models.DateTimeField("fim", null=True, blank=True)
    note = models.TextField("nota", blank=True)

    class Meta:
        verbose_name = "registo de etapa"
        verbose_name_plural = "registos de etapa"
        ordering = ["id"]

    def __str__(self):
        return f"{self.work} · {self.stage}"


class PlannedStage(models.Model):
    """Data prevista para uma etapa de um trabalho."""

    work = models.ForeignKey("trabalhos.Work", on_delete=models.CASCADE, related_name="planned_stages")
    stage = models.ForeignKey(Stage, on_delete=models.CASCADE, related_name="planned")
    date = models.DateField("data prevista")

    class Meta:
        verbose_name = "data prevista de etapa"
        verbose_name_plural = "datas previstas de etapas"
        unique_together = [("work", "stage")]

    def __str__(self):
        return f"{self.work} · {self.stage} · {self.date}"
