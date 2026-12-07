"""Encomendas (WorkOrder) e trabalhos (Work), dentes, materiais físicos, notas, ficheiros e histórico."""

from django.conf import settings
from django.db import models
from django.utils import timezone


class Patient(models.Model):
    reference = models.CharField("nome ou identificador", max_length=150)

    class Meta:
        verbose_name = "paciente"
        verbose_name_plural = "pacientes"

    def __str__(self):
        return self.reference


class WorkType(models.Model):
    name = models.CharField("nome", max_length=80, unique=True)
    description = models.CharField("descrição", max_length=255, blank=True)

    class Meta:
        verbose_name = "tipo de trabalho"
        verbose_name_plural = "tipos de trabalho"
        ordering = ["name"]

    def __str__(self):
        return self.name

    @property
    def stage_sequence(self):
        return [index.stage for index in self.stage_indexes.select_related("stage").order_by("position")]


class Tooth(models.Model):
    """Dente (notação FDI: 11 a 48)."""

    number = models.PositiveSmallIntegerField("número", unique=True)
    name = models.CharField("nome", max_length=80, blank=True)

    class Meta:
        verbose_name = "dente"
        verbose_name_plural = "dentes"
        ordering = ["number"]

    def __str__(self):
        return str(self.number)


class WorkOrder(models.Model):
    """Encomenda (Order): agrupa os trabalhos que partilham cliente, paciente e consulta."""

    client = models.ForeignKey("clientes.Client", on_delete=models.PROTECT, related_name="orders", verbose_name="cliente")
    dentist = models.ForeignKey("clientes.Dentist", on_delete=models.SET_NULL, null=True, blank=True, related_name="orders", verbose_name="médico dentista"
    )
    patient = models.ForeignKey(Patient, on_delete=models.PROTECT, related_name="orders", verbose_name="paciente")
    patient_sex = models.CharField(
        "sexo", max_length=12, choices=[("F", "Feminino"), ("M", "Masculino"), ("O", "Outro")], default="F"
    )
    patient_age = models.PositiveSmallIntegerField("idade", default=0)
    next_appointment = models.DateTimeField("próxima consulta")
    created_at = models.DateTimeField("criado em", default=timezone.now)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="created_orders", verbose_name="criado por")
    accepted_at = models.DateTimeField("aceite em", null=True, blank=True)
    accepted_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="accepted_orders", verbose_name="aceite por"
    )
    deadline = models.DateField("data limite", null=True, blank=True)
    finished_at = models.DateTimeField("concluído em", null=True, blank=True)

    class Meta:
        verbose_name = "encomenda"
        verbose_name_plural = "encomendas"
        ordering = ["next_appointment"]

    def __str__(self):
        return self.code

    @property
    def code(self):
        return f"ID-{self.pk:03d}" if self.pk else "ID-novo"

    @property
    def is_accepted(self):
        return self.accepted_at is not None

    def compute_status(self):
        statuses = [work.status for work in self.works.all()]
        if not statuses:
            return Work.Status.PENDING
        if all(status == Work.Status.COMPLETED for status in statuses):
            return Work.Status.COMPLETED
        if Work.Status.IN_PRODUCTION in statuses:
            return Work.Status.IN_PRODUCTION
        if Work.Status.ON_HOLD in statuses:
            return Work.Status.ON_HOLD
        return Work.Status.PENDING

    @property
    def status(self):
        return self.compute_status()

    @property
    def status_label(self):
        return Work.Status(self.compute_status()).label

    @property
    def urgency(self):
        """normal | soon | overdue, segundo a próxima consulta."""
        if self.status == Work.Status.COMPLETED:
            return "normal"
        delta = (self.next_appointment - timezone.now()).total_seconds()
        if delta < 0:
            return "overdue"
        if delta <= 72 * 3600:
            return "soon"
        return "normal"


class Work(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Por aprovar"
        IN_PRODUCTION = "in_production", "Em produção"
        ON_HOLD = "on_hold", "Em espera"
        COMPLETED = "completed", "Concluído"

    class Nature(models.TextChoices):
        DIGITAL = "digital", "Digital"
        PHYSICAL = "physical", "Físico"

    order = models.ForeignKey(WorkOrder, on_delete=models.CASCADE, related_name="works", verbose_name="encomenda")
    work_type = models.ForeignKey(WorkType, on_delete=models.PROTECT, related_name="works", verbose_name="tipo de trabalho")
    material = models.ForeignKey("materiais.Material", on_delete=models.PROTECT, related_name="works", verbose_name="material")
    color = models.ForeignKey("materiais.Color", on_delete=models.PROTECT, null=True, blank=True, related_name="works", verbose_name="cor")
    nature = models.CharField("natureza", max_length=10, choices=Nature.choices, default=Nature.DIGITAL)
    status = models.CharField("estado", max_length=15, choices=Status.choices, default=Status.PENDING)
    additional_information = models.TextField("informação adicional", blank=True)
    teeth = models.ManyToManyField(Tooth, through="WorkTooth", related_name="works", verbose_name="dentes")

    class Meta:
        verbose_name = "trabalho"
        verbose_name_plural = "trabalhos"
        ordering = ["order", "id"]

    def __str__(self):
        return f"{self.code} · {self.work_type}"

    @property
    def letter(self):
        ids = list(self.order.works.order_by("id").values_list("id", flat=True))
        return chr(65 + ids.index(self.pk)) if self.pk in ids else "A"

    @property
    def code(self):
        return f"{self.order.code}-{self.letter}"

    @property
    def tooth_numbers(self):
        return sorted(self.teeth.values_list("number", flat=True))

    @property
    def current_record(self):
        """Registo de etapa em aberto (etapa atual), se existir."""
        return self.stage_records.filter(ended_at__isnull=True).order_by("-id").first()

    @property
    def open_record(self):
        """Como `current_record`, mas usa os registos já carregados (evita consultas extra)."""
        records = [record for record in self.stage_records.all() if record.ended_at is None]
        return max(records, key=lambda record: record.pk) if records else None

    @property
    def is_finished(self):
        return self.status == self.Status.COMPLETED


class WorkTooth(models.Model):
    work = models.ForeignKey(Work, on_delete=models.CASCADE)
    tooth = models.ForeignKey(Tooth, on_delete=models.CASCADE)

    class Meta:
        verbose_name = "dente do trabalho"
        verbose_name_plural = "dentes dos trabalhos"
        unique_together = [("work", "tooth")]


class PhysicalMaterial(models.Model):
    """Material físico enviado pelo cliente (moldes, impressões, modelos...)."""

    work = models.ForeignKey(Work, on_delete=models.CASCADE, related_name="physical_materials")
    description = models.CharField("descrição", max_length=255)
    shipping_date = models.DateField("data de envio")
    additional_information = models.CharField("informação adicional", max_length=255, blank=True)

    class Meta:
        verbose_name = "material físico"
        verbose_name_plural = "materiais físicos"
        ordering = ["id"]

    def __str__(self):
        return self.description


class Note(models.Model):
    order = models.ForeignKey(WorkOrder, on_delete=models.CASCADE, related_name="notes")
    work = models.ForeignKey(Work, on_delete=models.SET_NULL, null=True, blank=True, related_name="notes")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="notes")
    content = models.TextField("texto")
    is_public = models.BooleanField("visível para o cliente", default=False)
    created_at = models.DateTimeField(default=timezone.now)
    edited_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "nota"
        verbose_name_plural = "notas"
        ordering = ["created_at"]

    def __str__(self):
        return self.content[:40]


def work_file_path(instance, filename):
    return f"ordens/{instance.order_id}/{filename}"


class WorkFile(models.Model):
    order = models.ForeignKey(WorkOrder, on_delete=models.CASCADE, related_name="files")
    work = models.ForeignKey(Work, on_delete=models.SET_NULL, null=True, blank=True, related_name="files")
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="uploaded_files")
    file = models.FileField(upload_to=work_file_path)
    original_name = models.CharField("nome", max_length=255)
    category = models.CharField("categoria", max_length=80, blank=True)
    size = models.PositiveBigIntegerField("tamanho (bytes)", default=0)
    is_public = models.BooleanField("partilhado com o cliente", default=False)
    uploaded_at = models.DateTimeField(default=timezone.now)

    class Meta:
        verbose_name = "ficheiro"
        verbose_name_plural = "ficheiros"
        ordering = ["uploaded_at"]

    def __str__(self):
        return self.original_name


class HistoryEvent(models.Model):
    """Registo de tudo o que acontece a uma encomenda (histórico e atividade recente)."""

    order = models.ForeignKey(WorkOrder, on_delete=models.CASCADE, related_name="history")
    work = models.ForeignKey(Work, on_delete=models.SET_NULL, null=True, blank=True, related_name="history")
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="history_events")
    text = models.CharField("evento", max_length=400)
    is_public = models.BooleanField("visível para o cliente", default=False)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        verbose_name = "evento do histórico"
        verbose_name_plural = "histórico"
        ordering = ["created_at", "id"]

    def __str__(self):
        return self.text
