"""Autenticação: login por email."""

from django import forms
from django.contrib.auth import views as auth_views
from django.contrib.auth.forms import AuthenticationForm


class LabAuthenticationForm(AuthenticationForm):
    error_messages = {
        "invalid_login": "Email ou palavra-passe inválidos.",
        "inactive": "A conta não está ativa. Contacte o laboratório.",
    }

    def confirm_login_allowed(self, user):
        if not user.is_active:
            raise forms.ValidationError(self.error_messages["inactive"], code="inactive")


class LabLoginView(auth_views.LoginView):
    template_name = "accounts/login.html"
    authentication_form = LabAuthenticationForm
    redirect_authenticated_user = True
