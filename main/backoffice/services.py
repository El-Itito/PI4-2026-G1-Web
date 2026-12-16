import json
import time

import requests
from django.http import JsonResponse

API_URL = "https://pi4-2026-g1-api.onrender.com/"


def get_api_token(result):
    if not isinstance(result, dict):
        return None

    candidates = (
        "token",
        "access_token",
        "accessToken",
        "jwt",
        "auth_token",
        "authToken",
    )

    for container in (result, result.get("data"), result.get("result")):
        if not isinstance(container, dict):
            continue
        for name in candidates:
            value = container.get(name)
            if isinstance(value, str) and value:
                return value

    return None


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
        api_token = get_api_token(result)

        for cookie in response.cookies:
            max_age = (
                max(0, cookie.expires - int(time.time()))
                if cookie.expires is not None
                else None
            )
            cookie_attributes = {
                key.lower(): value for key, value in cookie._rest.items()
            }
            visible_cookie = cookie.name.lower() in {
                "token",
                "access_token",
                "accesstoken",
                "jwt",
                "auth_token",
                "authtoken",
            }
            django_response.set_cookie(
                cookie.name,
                cookie.value,
                max_age=max_age,
                path="/",
                secure=cookie.secure or request.is_secure(),
                httponly=False if visible_cookie else "httponly" in cookie_attributes,
                samesite=cookie_attributes.get("samesite") or "Lax",
            )
            if visible_cookie:
                api_token = api_token or cookie.value

        if api_token:
            django_response.set_cookie(
                "token",
                api_token,
                max_age=60 * 60 * 24,
                path="/",
                secure=request.is_secure(),
                httponly=False,
                samesite="Lax",
            )

    return django_response


def permissions(request, user_id):
    if request.method != "GET":
        return JsonResponse({"error": "GET required"}, status=405)

    try:
        response = requests.get(
            f"{API_URL}permissions/{user_id}",
            cookies=request.COOKIES,
            timeout=(3, 10),
        )
    except requests.RequestException:
        return JsonResponse({"error": "Permissions service unavailable"}, status=502)

    try:
        result = response.json()
    except ValueError:
        result = {"message": response.text}

    return JsonResponse(result, safe=False, status=response.status_code)


def search_clients(request, name):
    if request.method != "GET":
        return JsonResponse({"error": "GET required"}, status=405)

    try:
        response = requests.get(
            f"{API_URL}clients/search/{name}",
            cookies=request.COOKIES,
            timeout=(3, 10),
        )
    except requests.RequestException:
        return JsonResponse({"error": "Clients service unavailable"}, status=502)

    try:
        result = response.json()
    except ValueError:
        result = {"message": response.text}

    return JsonResponse(result, safe=False, status=response.status_code)


def client_by_user_id(request, user_id):
    if request.method != "GET":
        return JsonResponse({"error": "GET required"}, status=405)

    try:
        response = requests.get(
            f"{API_URL}clients/byUserId/{user_id}",
            cookies=request.COOKIES,
            timeout=(3, 10),
        )
    except requests.RequestException:
        return JsonResponse({"error": "Clients service unavailable"}, status=502)

    try:
        result = response.json()
    except ValueError:
        result = {"message": response.text}

    return JsonResponse(result, safe=False, status=response.status_code)


def work_types(request):
    if request.method != "GET":
        return JsonResponse({"error": "GET required"}, status=405)

    try:
        response = requests.get(
            f"{API_URL}work-types",
            cookies=request.COOKIES,
            timeout=(3, 10),
        )
    except requests.RequestException:
        return JsonResponse({"error": "Work types service unavailable"}, status=502)

    try:
        result = response.json()
    except ValueError:
        result = {"message": response.text}

    return JsonResponse(result, safe=False, status=response.status_code)


def teeth(request):
    if request.method != "GET":
        return JsonResponse({"error": "GET required"}, status=405)

    try:
        response = requests.get(
            f"{API_URL}teeth",
            cookies=request.COOKIES,
            timeout=(3, 10),
        )
    except requests.RequestException:
        return JsonResponse({"error": "Teeth service unavailable"}, status=502)

    try:
        result = response.json()
    except ValueError:
        result = {"message": response.text}

    return JsonResponse(result, safe=False, status=response.status_code)


def materials(request):
    if request.method != "GET":
        return JsonResponse({"error": "GET required"}, status=405)

    try:
        response = requests.get(
            f"{API_URL}materials",
            cookies=request.COOKIES,
            timeout=(3, 10),
        )
    except requests.RequestException:
        return JsonResponse({"error": "Materials service unavailable"}, status=502)

    try:
        result = response.json()
    except ValueError:
        result = {"message": response.text}

    return JsonResponse(result, safe=False, status=response.status_code)


def colors(request):
    if request.method != "GET":
        return JsonResponse({"error": "GET required"}, status=405)

    try:
        response = requests.get(
            f"{API_URL}colors",
            cookies=request.COOKIES,
            timeout=(3, 10),
        )
    except requests.RequestException:
        return JsonResponse({"error": "Colors service unavailable"}, status=502)

    try:
        result = response.json()
    except ValueError:
        result = {"message": response.text}

    return JsonResponse(result, safe=False, status=response.status_code)


def create_work_order(request):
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
            f"{API_URL}work-orders",
            json=data,
            cookies=request.COOKIES,
            timeout=(3, 10),
        )
    except requests.RequestException:
        return JsonResponse({"error": "Work order service unavailable"}, status=502)

    try:
        result = response.json()
    except ValueError:
        result = {"message": response.text}

    return JsonResponse(result, safe=False, status=response.status_code)


def create_work(request):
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
            f"{API_URL}works",
            json=data,
            cookies=request.COOKIES,
            timeout=(3, 10),
        )
    except requests.RequestException:
        return JsonResponse({"error": "Work service unavailable"}, status=502)

    try:
        result = response.json()
    except ValueError:
        result = {"message": response.text}

    return JsonResponse(result, safe=False, status=response.status_code)