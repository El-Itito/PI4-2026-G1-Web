from django.contrib import admin

from .models import Color, Material

admin.site.register([Material, Color])
