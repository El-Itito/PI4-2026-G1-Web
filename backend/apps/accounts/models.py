"""Utilizadores, funções e permissões."""

from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.utils import timezone


class UserManager(BaseUserManager):
    use_in_migrations = True

    def create_user(self, email, password=None, **extra):
        if not email:
            raise ValueError("O email é obrigatório.")
        user = self.model(email=self.normalize_email(email), **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra):
        extra.setdefault("account_type", User.AccountType.ADMIN)
        extra.setdefault("account_status", User.AccountStatus.ACTIVE)
        extra.setdefault("is_superuser", True)
        return self.create_user(email, password, **extra)


class Role(models.Model):
    """Função atribuída a um utilizador (conjunto de permissões)."""

    name = models.CharField("nome", max_length=80, unique=True)
    description = models.CharField("descrição", max_length=255, blank=True)
    base_type = models.CharField(
        "tipo",
        max_length=10,
        choices=[("admin", "Administrador"), ("worker", "Colaborador"), ("client", "Cliente")],
        default="worker",
    )
    protected = models.BooleanField("protegida", default=False, help_text="Funções protegidas não podem ser alteradas.")

    class Meta:
        verbose_name = "função"
        verbose_name_plural = "funções"
        ordering = ["name"]

    def __str__(self):
        return self.name


class Permission(models.Model):
    """Elemento do laboratório sobre o qual se concedem permissões."""

    code = models.SlugField("código", max_length=40, unique=True)
    name = models.CharField("nome", max_length=80)
    description = models.CharField("descrição", max_length=255, blank=True)

    class Meta:
        verbose_name = "permissão"
        verbose_name_plural = "permissões"
        ordering = ["id"]

    def __str__(self):
        return self.name


class RolePermission(models.Model):
    """O que uma função pode fazer em cada elemento: criar, consultar e editar."""

    role = models.ForeignKey(Role, on_delete=models.CASCADE, related_name="permissions")
    permission = models.ForeignKey(Permission, on_delete=models.CASCADE, related_name="role_permissions")
    can_create = models.BooleanField("criar", default=False)
    can_view = models.BooleanField("consultar", default=False)
    can_edit = models.BooleanField("editar", default=False)

    class Meta:
        verbose_name = "permissão da função"
        verbose_name_plural = "permissões das funções"
        unique_together = [("role", "permission")]

    def __str__(self):
        return f"{self.role} · {self.permission}"


class User(AbstractBaseUser, PermissionsMixin):
    class AccountType(models.TextChoices):
        ADMIN = "admin", "Administrador"
        WORKER = "worker", "Colaborador"
        CLIENT = "client", "Cliente"

    class AccountStatus(models.TextChoices):
        ACTIVE = "active", "Ativo"
        INACTIVE = "inactive", "Inativo"
        VERIFICATION = "verification", "Por verificar"

    email = models.EmailField("email", unique=True)
    name = models.CharField("nome", max_length=150)
    account_type = models.CharField("tipo de conta", max_length=10, choices=AccountType.choices, default=AccountType.CLIENT)
    account_status = models.CharField(
        "estado da conta", max_length=15, choices=AccountStatus.choices, default=AccountStatus.VERIFICATION
    )
    contact_info = models.CharField("contacto", max_length=150, blank=True)
    role = models.ForeignKey(Role, on_delete=models.SET_NULL, null=True, blank=True, related_name="users", verbose_name="função")
    created_at = models.DateTimeField("criado em", default=timezone.now)

    objects = UserManager()
    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["name"]

    class Meta:
        verbose_name = "utilizador"
        verbose_name_plural = "utilizadores"
        ordering = ["name"]

    def __str__(self):
        return self.name or self.email

    # O Django só deixa entrar contas ativas.
    @property
    def is_active(self):
        return self.account_status == self.AccountStatus.ACTIVE

    # Acesso ao /admin/ do Django: administradores.
    @property
    def is_staff(self):
        return self.is_superuser or self.account_type == self.AccountType.ADMIN

    @property
    def is_admin(self):
        return self.account_type == self.AccountType.ADMIN

    @property
    def is_worker(self):
        return self.account_type == self.AccountType.WORKER

    @property
    def is_client(self):
        return self.account_type == self.AccountType.CLIENT

    @property
    def initials(self):
        parts = [p for p in self.name.replace("Dr.", "").replace("Dra.", "").split() if p]
        return "".join(p[0] for p in parts[:2]).upper() or "?"

    def can(self, code, action):
        """Verifica uma permissão (`action` = create | view | edit) sobre um elemento."""
        from apps.accounts.permissions import user_can

        return user_can(self, code, action)
