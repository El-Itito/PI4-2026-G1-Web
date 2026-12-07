"""
URL configuration for dentalLab project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib.auth import views as auth_views
from django.urls import include, path, re_path
from django.views.generic import RedirectView

from .backoffice_page import backoffice_page

urlpatterns = [
    path('', include('frontend.urls')),
    # API usada pelas páginas do BackOffice (/api/...)
    path('', include('apps.api.urls')),
    # ligação do convite por email para definir a palavra-passe
    path('definir-palavra-passe/<uidb64>/<token>/',
         auth_views.PasswordResetConfirmView.as_view(
             template_name='accounts/password_confirm.html', success_url='/backoffice/login'),
         name='password_reset_confirm'),
    path('entrar/', RedirectView.as_view(url='/backoffice/login'), name='login'),
    # páginas do BackOffice (React); /backoffice/api/ continua a ser da app backoffice
    re_path(r'^backoffice/(?!api/).*$', backoffice_page),
    path('backoffice/', include('backoffice.urls')),
]
