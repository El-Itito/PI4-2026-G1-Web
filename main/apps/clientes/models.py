"""Clientes (clínicas, consultórios, dentistas independentes) e os seus médicos dentistas."""

from django.conf import settings
from django.db import models


class Client(models.Model):
    class ClientType(models.TextChoices):
        CLINIC = "clinica", "Clínica"
        OFFICE = "consultorio", "Consultório"
        DENTIST = "dentista", "Dentista independente"
        OTHER = "outra", "Outra entidade"

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="client_profile", verbose_name="utilizador")
    client_type = models.CharField("tipo de cliente", max_length=15, choices=ClientType.choices, default=ClientType.CLINIC)
    nif = models.CharField("NIF", max_length=9, unique=True)
    address = models.CharField("morada", max_length=255, blank=True)

    class Meta:
        verbose_name = "cliente"
        verbose_name_plural = "clientes"
        ordering = ["user__name"]

    def __str__(self):
        return self.user.name

    @property
    def name(self):
        return self.user.name


class Dentist(models.Model):
    """Médico dentista, com conta própria. Pode estar associado a várias clínicas."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="dentist_profile", verbose_name="utilizador")
    clients = models.ManyToManyField(Client, related_name="dentists", verbose_name="clientes", blank=True)

    class Meta:
        verbose_name = "dentista"
        verbose_name_plural = "dentistas"
        ordering = ["user__name"]

    def __str__(self):
        return self.user.name
