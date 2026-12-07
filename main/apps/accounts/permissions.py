"""
Permissões: quem pode fazer o quê.

Cada função tem, para cada elemento do laboratório, três permissões: criar,
consultar e editar. Os administradores podem tudo. Sem função atribuída, usam-se
as permissões por omissão do tipo de conta.
"""

from django.db.models import Q

# código, nome, descrição
RESOURCES = [
    ("trabalhos", "Trabalhos", "Ordens de trabalho, consultas e estado"),
    ("producao", "Produção", "Etapas, atribuições e histórico"),
    ("clientes", "Clientes", "Entidades e contactos"),
    ("colaboradores", "Colaboradores", "Contas internas e perfis"),
    ("notas_internas", "Notas internas", "Notas e anexos privados do laboratório"),
    ("documentos_partilhados", "Documentos partilhados", "Conteúdo explicitamente visível ao cliente"),
    ("comunicacao", "Comunicação", "Mensagens associadas aos trabalhos"),
    ("catalogos", "Catálogos", "Tipos de trabalho, materiais e cores"),
]

ACTIONS = ("create", "view", "edit")


def default_permissions(mode):
    """Matriz por omissão: {código: (criar, consultar, editar)} para um tipo de função."""
    matrix = {}
    for code, _name, _description in RESOURCES:
        if mode == "admin":
            matrix[code] = (True, True, True)
        elif mode == "worker":
            edit = code in {"trabalhos", "producao", "notas_internas"}
            # O colaborador executa trabalhos mas não os cria nem aceita.
            create = (edit or code == "comunicacao") and code != "trabalhos"
            view = create or code in {"clientes", "documentos_partilhados", "catalogos"}
            matrix[code] = (create, view, edit)
        elif mode == "reception":
            edit = code in {"trabalhos", "clientes", "documentos_partilhados", "comunicacao"}
            view = edit or code in {"producao", "catalogos"}
            matrix[code] = (edit, view, edit)
        else:  # client
            allowed = code in {"trabalhos", "documentos_partilhados", "comunicacao"}
            matrix[code] = (
                allowed and code != "documentos_partilhados",
                allowed,
                allowed and code == "comunicacao",
            )
    return matrix


def user_can(user, code, action):
    if not user.is_authenticated:
        return False
    if user.is_superuser or user.account_type == "admin":
        return True
    index = ACTIONS.index(action)
    if user.role_id:
        link = user.role.permissions.filter(permission__code=code).first()
        return bool(link and (link.can_create, link.can_view, link.can_edit)[index])
    mode = "worker" if user.account_type == "worker" else "client"
    return default_permissions(mode)[code][index]


def visible_orders(user, queryset):
    """Administradores e colaboradores veem tudo; clientes só as suas encomendas."""
    if not user.is_authenticated:
        return queryset.none()
    if user.account_type in ("admin", "worker") or user.is_superuser:
        return queryset
    return queryset.filter(
        Q(client__user=user) | Q(created_by=user) | Q(dentist__user=user) | Q(client__dentists__user=user)
    ).distinct()


def can_see_internal(user):
    """Notas, ficheiros e histórico internos: só o laboratório."""
    return user.is_authenticated and (user.is_superuser or user.account_type in ("admin", "worker"))


def can_edit_note(user, note):
    return user.is_superuser or user.account_type == "admin" or (user.account_type == "worker" and note.author_id == user.pk)


def can_edit_order(user, order):
    if user.is_superuser or user.account_type == "admin":
        return True
    return user.account_type == "client" and not order.is_accepted and order in visible_orders(user, type(order).objects.all())


def require_permission(user, code, action):
    """Levanta 403 se o utilizador não tiver a permissão (ou for um cliente)."""
    from django.core.exceptions import PermissionDenied

    if not user.can(code, action) or user.is_client:
        raise PermissionDenied
