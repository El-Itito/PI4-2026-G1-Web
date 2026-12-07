from django.contrib import admin

from apps.etapas.models import StageIndex

from .models import HistoryEvent, Note, Patient, PhysicalMaterial, Tooth, Work, WorkFile, WorkOrder, WorkType


class StageIndexInline(admin.TabularInline):
    model = StageIndex
    extra = 0


@admin.register(WorkType)
class WorkTypeAdmin(admin.ModelAdmin):
    inlines = [StageIndexInline]


class WorkInline(admin.TabularInline):
    model = Work
    extra = 0


@admin.register(WorkOrder)
class WorkOrderAdmin(admin.ModelAdmin):
    list_display = ["code", "client", "patient", "next_appointment", "deadline"]
    inlines = [WorkInline]


admin.site.register([Patient, Tooth, Work, PhysicalMaterial, Note, WorkFile, HistoryEvent])
