# Lab Catarina Domingos — Backoffice (Django)

Aplicação Django do laboratório de prótese dentária: trabalhos (encomendas), produção por etapas, clientes e
dentistas, notas, ficheiros, mensagens, funções e permissões, e catálogos. Os modelos seguem o modelo físico
do relatório da Fase 2. O aspeto reaproveita o CSS do protótipo (preto, branco e dourado).

## Arrancar

Requer Python 3.12 (ou 3.10+).

```bash
cd backend
python3.12 -m venv .venv
./.venv/bin/pip install -r requirements.txt
./.venv/bin/python manage.py migrate
./.venv/bin/python manage.py seed_lab --demo      # catálogos, funções e dados de exemplo
./.venv/bin/python manage.py runserver 8000
```

Abrir <http://localhost:8000>. Contas de demonstração (palavra-passe `lab12345`, **só para desenvolvimento**):

| Perfil | Email |
| --- | --- |
| Administrador | `admin@lab.pt` |
| Colaborador | `rui@lab.pt` |
| Cliente | `geral@clinicaexemplo.pt` |

Sem `--demo`, `seed_lab` só cria catálogos, funções e permissões; depois crie o primeiro administrador com
`./.venv/bin/python manage.py createsuperuser`.

## Testes

```bash
./.venv/bin/python manage.py test
```

Cobrem o login, a visibilidade (o cliente só vê o que é seu), as permissões por perfil, o prazo obrigatório ao
aceitar, o fluxo de etapas (assumir, passar a outro colaborador, espera com justificação, concluir), criar e
editar trabalhos, notas, ficheiros e os formulários de clientes, funções e catálogos.

## Perfis

- **Administrador**: tudo, incluindo aceitar trabalhos (com prazo), gerir clientes, funções e catálogos.
- **Colaborador**: vê todos os trabalhos, assume etapas, escreve notas e carrega ficheiros. Não cria nem aceita.
- **Cliente**: vê só os trabalhos da sua entidade, com estado simplificado e sem notas, ficheiros ou histórico
  internos; cria pedidos e edita-os enquanto não forem aceites.

As permissões são verificadas no servidor (`apps/accounts/permissions.py` e `apps/trabalhos/services.py`). As funções e a matriz de
permissões são editáveis em **Funções**.

## Base de dados e produção

Por omissão usa SQLite. Para outro servidor (por exemplo o do DI da ESTGV) defina variáveis de ambiente:
`DB_ENGINE` (ex.: `django.db.backends.postgresql`), `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`.
Em produção defina também `DJANGO_SECRET_KEY`, `DJANGO_DEBUG=false`, `DJANGO_ALLOWED_HOSTS` e as credenciais de
email (`EMAIL_HOST`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD`, `DJANGO_EMAIL_BACKEND`). Em desenvolvimento os emails
(convites para definir a palavra-passe) aparecem no terminal.

Os ficheiros enviados ficam em `media/` e só são descarregados por `/ficheiros/<id>/`, que verifica a permissão.

## Estrutura

```
backend/
├── config/            definições, URLs, e o que é partilhado pelas páginas
│   ├── templates/lab/   base.html (menu e barra superior) e ícones
│   └── static/lab/      CSS (do protótipo), JavaScript e favicon
├── apps/              uma app Django por área do laboratório
│   ├── accounts/        utilizadores, funções, permissões, login e emails de convite
│   ├── dashboard/       painel (visão geral) por perfil
│   ├── trabalhos/       encomendas e trabalhos: lista, detalhe, criar/editar, notas, ficheiros, histórico
│   │                    (também tem as regras de negócio em services.py e o comando seed_lab)
│   ├── clientes/        clientes e médicos dentistas
│   ├── colaboradores/   utilizadores do laboratório e matriz de permissões das funções
│   ├── materiais/       catálogos: tipos de trabalho, etapas, materiais e cores
│   ├── etapas/          etapas, ordem por tipo de trabalho e registo de cada passagem
│   └── mensagens/       conversa entre o laboratório e o cliente
├── manage.py
└── requirements.txt
```

Cada app tem os seus `models.py`, `views.py`, `urls.py`, `admin.py` e `templates/<app>/`.
