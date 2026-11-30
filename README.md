# PI4-2026-G1-Web — Lab Catarina Domingos

Backoffice do laboratório de prótese dentária **Lab Catarina Domingos** (Projeto Integrado IV, ESTGV).
Gestão de trabalhos (encomendas), produção por etapas, clientes e dentistas, notas, ficheiros, mensagens,
funções e permissões, e catálogos.

## Estrutura

```
.
├── frontend/     Interface em React/Next.js (páginas, componentes e serviços de ligação à API)
├── backend/      Aplicação Django (apps/, config/, manage.py) — a que está em uso
├── arquivo/      Material antigo, só para consulta
└── README.md
```

- `frontend/src/` tem `components/` (menu, barra superior, layout), `pages/` (dashboard, trabalhos, clientes, login),
  `services/` (cliente HTTP, autenticação e carregamento de dados) e `index.css`.
- `backend/apps/` tem uma app Django por área: `accounts`, `dashboard`, `trabalhos`, `clientes`, `colaboradores`,
  `materiais`, `etapas` e `mensagens`.

## Arrancar

Requer Python 3.12 (ou 3.10+). Instruções completas, contas de demonstração, testes e configuração da base de
dados em [`backend/README.md`](backend/README.md). Resumo:

```bash
cd backend
python3.12 -m venv .venv
./.venv/bin/pip install -r requirements.txt
./.venv/bin/python manage.py migrate
./.venv/bin/python manage.py seed_lab --demo
./.venv/bin/python manage.py runserver 8000      # http://localhost:8000
```

### Frontend (React/Next.js)

```bash
cd frontend
npm install
npm run dev -- -p 3100                           # http://localhost:3100
```

Atenção: o código do `frontend/` está ligado à API Express do Render (`frontend/src/services/`), e **ainda não** ao
Django. Enquanto isso não for feito, as páginas servidas pelo Django (`backend/`) são a interface completa.

## Perfis

Administrador (tudo, incluindo aceitar trabalhos com prazo), Colaborador (executa etapas, escreve notas) e
Cliente (vê só os seus trabalhos). As permissões são verificadas no servidor.
