import json
import time

import requests
from django.http import JsonResponse

API_URL = "https://pi4-2026-g1-api.onrender.com/"


def login(request):
    if request.method != "POST":
        return JsonResponse({"error": "POST required"}, status=405)

    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({"error": "Invalid JSON"}, status=400)

    if not isinstance(data, dict):
        return JsonResponse({"error": "Expected a JSON object"}, status=400)

    try:
        response = requests.post(
            f"{API_URL}tokens",
            json={"email": data.get("email"), "password": data.get("password")},
            timeout=(3, 10),
        )
    except requests.RequestException:
        return JsonResponse({"error": "Login service unavailable"}, status=502)

    try:
        result = response.json()
    except ValueError:
        result = {"message": response.text}

    if not isinstance(result, dict):
        result = {"data": result}

    django_response = JsonResponse(result, status=response.status_code)

    if response.ok:
        django_response.set_signed_cookie(
            "backoffice_user", data.get("email"), httponly=True, samesite="Lax", secure=request.is_secure()
        )
        for cookie in response.cookies:
            max_age = (
                max(0, cookie.expires - int(time.time()))
                if cookie.expires is not None
                else None
            )
            cookie_attributes = {
                key.lower(): value for key, value in cookie._rest.items()
            }
            django_response.set_cookie(
                cookie.name,
                cookie.value,
                max_age=max_age,
                path="/",
                secure=cookie.secure or request.is_secure(),
                httponly="httponly" in cookie_attributes,
                samesite=cookie_attributes.get("samesite") or "Lax",
            )

    return django_response