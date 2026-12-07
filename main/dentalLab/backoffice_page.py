"""Serve a página do BackOffice (React). As rotas internas são tratadas no browser."""

import json

from django.conf import settings
from django.shortcuts import render
from django.templatetags.static import static

ENTRY = "src/backoffice/main.jsx"


def backoffice_page(request):
    if settings.DEBUG:
        return render(request, "backoffice_app.html", {"vite": settings.DJANGO_BRIDGE["VITE_DEVSERVER_URL"]})

    # Em produção os nomes dos ficheiros vêm do manifest criado pelo "npm run build"
    manifest = json.loads((settings.BASE_DIR / "client" / "dist" / ".vite" / "manifest.json").read_text())
    entry = manifest[ENTRY.lstrip("/")]
    styles, pending = [], [entry]
    while pending:
        chunk = pending.pop()
        styles += [static(css) for css in chunk.get("css", [])]
        pending += [manifest[name] for name in chunk.get("imports", [])]
    return render(request, "backoffice_app.html", {"script": static(entry["file"]), "styles": styles})
