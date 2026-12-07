from django.contrib import admin

from .models import Client, Dentist

admin.site.register([Client, Dentist])
