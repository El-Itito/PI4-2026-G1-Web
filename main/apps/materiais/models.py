"""Catálogos de materiais e cores."""

from django.db import models


class Material(models.Model):
    name = models.CharField("nome", max_length=80, unique=True)
    description = models.CharField("descrição", max_length=255, blank=True)

    class Meta:
        verbose_name = "material"
        verbose_name_plural = "materiais"
        ordering = ["name"]

    def __str__(self):
        return self.name


class Color(models.Model):
    name = models.CharField("nome", max_length=80, unique=True)
    description = models.CharField("descrição", max_length=255, blank=True)

    class Meta:
        verbose_name = "cor"
        verbose_name_plural = "cores"
        ordering = ["name"]

    def __str__(self):
        return self.name
