#!/usr/bin/env bash
# Versão para Mac do start-dev.ps1: arranca o Django (8000) e o React/Vite (5173).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
CLIENT="$ROOT/client"
PYTHON="$ROOT/.venv/bin/python"

# Ambiente Python do projeto (o Django 5.2 precisa de Python 3.10 ou mais recente)
if [ ! -x "$PYTHON" ]; then
    BASE=""
    for candidate in python3.13 python3.12 python3.11 python3.10 python3; do
        if command -v "$candidate" >/dev/null &&
            "$candidate" -c 'import sys; sys.exit(sys.version_info < (3, 10))'; then
            BASE="$candidate"
            break
        fi
    done
    if [ -z "$BASE" ]; then
        echo "Não encontrei Python 3.10 ou mais recente." >&2
        exit 1
    fi
    echo "A criar o ambiente Python em .venv..."
    "$BASE" -m venv "$ROOT/.venv"
fi

if ! "$PYTHON" -c 'import django, django_bridge' 2>/dev/null; then
    echo "A instalar as dependências do Python..."
    "$PYTHON" -m pip install -r "$ROOT/requirements.txt"
fi

if ! command -v npm >/dev/null; then
    echo "Não encontrei o npm. Instala o Node.js." >&2
    exit 1
fi

if [ ! -x "$CLIENT/node_modules/.bin/vite" ]; then
    echo "A instalar as dependências do React..."
    (cd "$CLIENT" && npm install)
fi

for port in 8000 5173; do
    if lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null; then
        echo "A porta $port já está ocupada. Pára o servidor que está a correr (Ctrl+C) e tenta outra vez." >&2
        exit 1
    fi
done

echo "A aplicar as migrações do Django..."
"$PYTHON" "$ROOT/manage.py" migrate

# Os dois servidores correm neste terminal; Ctrl+C pára os dois
trap 'trap - INT TERM EXIT; kill 0' INT TERM EXIT
"$PYTHON" "$ROOT/manage.py" runserver 127.0.0.1:8000 &
(cd "$CLIENT" && npm run dev -- --host localhost --strictPort) &

echo "Abre o site em http://127.0.0.1:8000 (o Vite fica em http://localhost:5173)."
wait
