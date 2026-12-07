from django.contrib import admin

from .models import Stage, StageRecord

admin.site.register([Stage, StageRecord])
