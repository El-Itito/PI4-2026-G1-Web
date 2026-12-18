from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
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

def _fetch_upstream_list(path, cookies):
    try:
        res = requests.get(f"{API_URL}{path}", cookies=cookies, timeout=(3, 10))
        if not res.ok:
            return []
        data = res.json()
        return data if isinstance(data, list) else []
    except (requests.RequestException, ValueError):
        return []


def _pick(record, *keys, default=None):
    if not isinstance(record, dict):
        return default
    for key in keys:
        if key in record and record[key] is not None:
            return record[key]
    return default


def _normalize_status(raw_status):
    if not isinstance(raw_status, str):
        return "Por aprovar"
    mapping = {
        "por aprovar": "Por aprovar",
        "pending": "Por aprovar",
        "em produção": "Em produção",
        "em producao": "Em produção",
        "in_progress": "Em produção",
        "em espera": "Em espera",
        "on_hold": "Em espera",
        "concluído": "Concluído",
        "concluido": "Concluído",
        "completed": "Concluído",
    }
    return mapping.get(raw_status.strip().lower(), raw_status)


def _format_pt_date(value):
    if not value or not isinstance(value, str):
        return "—"
    try:
        parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return parsed.strftime("%d/%m/%Y")
    except ValueError:
        return value[:10]


def _compute_urgency(next_appointment_str):
    if not next_appointment_str or not isinstance(next_appointment_str, str):
        return "normal"
    try:
        appt_date = date.fromisoformat(next_appointment_str[:10])
    except ValueError:
        return "normal"
    delta_days = (appt_date - date.today()).days
    if delta_days < 0:
        return "overdue"
    if delta_days <= 3:
        return "soon"
    return "normal"


def _derive_order_status(subworks):
    if not subworks:
        return "Por aprovar"
    statuses = [w["status"] for w in subworks]
    if "Em produção" in statuses:
        return "Em produção"
    if "Em espera" in statuses:
        return "Em espera"
    if all(s == "Concluído" for s in statuses):
        return "Concluído"
    return "Por aprovar"


def orders(request):
    if request.method == "GET":
        endpoints = [
            "work-orders",
            "works",
            "clients",
            "users",
            "work-types",
            "materials",
            "colors",
            "stages",
            "stage-record",
            "collaborators",
        ]
        with ThreadPoolExecutor(max_workers=len(endpoints)) as pool:
            results = dict(
                zip(
                    endpoints,
                    pool.map(lambda ep: _fetch_upstream_list(ep, request.COOKIES), endpoints),
                )
            )

        users_by_id = {
            _pick(u, "userId", "user_id"): _pick(u, "name", default="")
            for u in results["users"]
        }
        clients_by_id = {}
        client_user_ids = {}
        for c in results["clients"]:
            cid = _pick(c, "clientId", "client_id")
            uid = _pick(c, "userId", "user_id")
            client_user_ids[cid] = uid
            clients_by_id[cid] = users_by_id.get(uid) or _pick(c, "name") or f"Cliente #{cid}"

        work_types_by_id = {
            _pick(wt, "workTypeId", "work_type_id"): _pick(wt, "name", default="Trabalho")
            for wt in results["work-types"]
        }
        materials_by_id = {
            _pick(m, "materialId", "material_id"): _pick(m, "name", default="—")
            for m in results["materials"]
        }
        colors_by_id = {
            _pick(col, "colorId", "color_id"): _pick(col, "name", default="—")
            for col in results["colors"]
        }
        stages_by_id = {
            _pick(st, "stageId", "stage_id"): _pick(st, "name", default="Avaliação inicial")
            for st in results["stages"]
        }
        workers_by_id = {}
        for w in results["collaborators"]:
            wid = _pick(w, "workerId", "worker_id", "collaboratorId", "collaborator_id")
            uid = _pick(w, "userId", "user_id")
            workers_by_id[wid] = _pick(w, "name") or users_by_id.get(uid) or "Não atribuído"

        latest_stage_by_work = {}
        for sr in results["stage-record"]:
            wid = _pick(sr, "workId", "work_id")
            sr_id = _pick(sr, "stageRecordId", "stage_record_id", default=0)
            prev = latest_stage_by_work.get(wid)
            if prev is None or sr_id > _pick(prev, "stageRecordId", "stage_record_id", default=0):
                latest_stage_by_work[wid] = sr

        works_by_order = {}
        for w in results["works"]:
            wo_id = _pick(w, "workOrderId", "work_order_id")
            works_by_order.setdefault(wo_id, []).append(w)

        formatted_orders = []
        for wo in results["work-orders"]:
            wo_id = _pick(wo, "workOrderId", "work_order_id")
            order_code = f"OS-{wo_id}"
            cid = _pick(wo, "clientId", "client_id")
            raw_works = works_by_order.get(wo_id, [])

            subworks = []
            for idx, w in enumerate(raw_works):
                w_id = _pick(w, "workId", "work_id")
                sr = latest_stage_by_work.get(w_id)
                stage_name = (
                    stages_by_id.get(_pick(sr, "stageId", "stage_id"), "Avaliação inicial")
                    if sr
                    else "Avaliação inicial"
                )
                assignee_name = (
                    workers_by_id.get(_pick(sr, "workerId", "worker_id"), "Não atribuído")
                    if sr
                    else "Não atribuído"
                )
                raw_teeth = _pick(w, "toothIds", "tooth_ids", default=[])
                teeth_nums = [int(t) for t in raw_teeth if isinstance(t, (int, str)) and str(t).isdigit()]

                subworks.append({
                    "id": f"{order_code}-{chr(65 + idx)}",
                    "workId": w_id,
                    "type": work_types_by_id.get(_pick(w, "workTypeId", "work_type_id"), "Trabalho"),
                    "teeth": teeth_nums,
                    "material": materials_by_id.get(_pick(w, "materialId", "material_id"), "—"),
                    "color": colors_by_id.get(_pick(w, "colorId", "color_id"), "—"),
                    "status": _normalize_status(_pick(w, "status")),
                    "stage": stage_name,
                    "assignee": assignee_name,
                })

            first_nature = _pick(raw_works[0], "nature", default="Digital") if raw_works else "Digital"
            nature = "Físico" if str(first_nature).lower().startswith("f") else "Digital"
            next_appt = _pick(wo, "nextAppointmentDate", "next_appointment_date", default="")

            formatted_orders.append({
                "id": order_code,
                "workOrderId": wo_id,
                "clientId": cid,
                "clientUserId": client_user_ids.get(cid),
                "client": clients_by_id.get(cid, f"Cliente #{cid}"),
                "dentist": _pick(wo, "dentist", default=""),
                "patient": _pick(wo, "patientExternalId", "patient_external_id", "patientId", "patient_id", default="Paciente"),
                "type": " · ".join(sw["type"] for sw in subworks) or "Sem trabalhos",
                "nature": nature,
                "status": _derive_order_status(subworks),
                "stage": subworks[0]["stage"] if subworks else "Avaliação inicial",
                "assignee": subworks[0]["assignee"] if subworks else "Não atribuído",
                "created": _format_pt_date(_pick(wo, "creationDateTime", "creation_date_time")),
                "appointment": _format_pt_date(next_appt),
                "urgency": _compute_urgency(next_appt),
                "subWorks": subworks,
            })

        return JsonResponse(formatted_orders, safe=False)

    if request.method == "POST":
        try:
            body = json.loads(request.body)
        except (json.JSONDecodeError, UnicodeDecodeError):
            return JsonResponse({"error": "Invalid JSON"}, status=400)

        clients_list = _fetch_upstream_list("clients", request.COOKIES)
        raw_client_id = int(body.get("clientId", 0))
        resolved_client_id = raw_client_id
        for c in clients_list:
            if _pick(c, "clientId", "client_id") == raw_client_id or _pick(c, "userId", "user_id") == raw_client_id:
                resolved_client_id = _pick(c, "clientId", "client_id")
                break

        patient_str = str(body.get("patient", "")).strip()[:50]
        wo_payload = {
            "workOrderId": 0,
            "clientId": resolved_client_id,
            "patientId": patient_str,
            "nextAppointmentDate": str(body.get("appointment", ""))[:10],
            "patientExternalId": patient_str,
            "sex": str(body.get("sex", "")),
            "age": int(body["age"]) if str(body.get("age", "")).isdigit() else 0,
            "creationDateTime": datetime.now(timezone.utc).isoformat(),
        }

        try:
            wo_res = requests.post(
                f"{API_URL}work-orders",
                json=wo_payload,
                cookies=request.COOKIES,
                timeout=(3, 10),
            )
        except requests.RequestException:
            return JsonResponse({"error": "Work orders service unavailable"}, status=502)

        if not wo_res.ok:
            return JsonResponse(wo_res.json() if wo_res.content else {"error": "Failed to create work order"}, status=wo_res.status_code)

        created_wo = wo_res.json()
        new_wo_id = _pick(created_wo, "workOrderId", "work_order_id")

        materials_by_name = {
            _pick(m, "name"): _pick(m, "materialId", "material_id")
            for m in _fetch_upstream_list("materials", request.COOKIES)
        }
        colors_by_name = {
            _pick(c, "name"): _pick(c, "colorId", "color_id")
            for c in _fetch_upstream_list("colors", request.COOKIES)
        }

        created_works = []
        for w in body.get("works", []):
            work_payload = {
                "workId": 0,
                "workOrderId": new_wo_id,
                "workTypeId": int(w["workTypeId"]),
                "materialId": int(w.get("materialId") or materials_by_name.get(w.get("material"), 1)),
                "status": "Por aprovar",
                "colorId": int(w["colorId"]) if w.get("colorId") else colors_by_name.get(w.get("color")),
                "additionalInformation": str(w.get("additionalInformation", ""))[:200],
                "nature": str(w.get("nature", "Digital"))[:20],
                "toothIds": [int(t) for t in w.get("toothIds", [])],
            }
            w_res = requests.post(
                f"{API_URL}works",
                json=work_payload,
                cookies=request.COOKIES,
                timeout=(3, 10),
            )
            if w_res.ok:
                created_works.append(w_res.json())

        return JsonResponse({"workOrderId": new_wo_id, "works": created_works}, status=201)

    return JsonResponse({"error": "Method not allowed"}, status=405)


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


def work_order_detail(request, work_order_id):
    if request.method != "GET":
        return JsonResponse({"error": "GET required"}, status=405)

    try:
        response = requests.get(
            f"{API_URL}work-orders/{work_order_id}",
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
    if request.method == "GET":
        try:
            response = requests.get(
                f"{API_URL}works",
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
