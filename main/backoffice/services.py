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

# --------------------------------------------------------------------------
# Visão geral, Clientes e Catálogos: o Django pede os dados à API (com o token
# do utilizador) e devolve ao React só o que as páginas precisam.
# --------------------------------------------------------------------------

class ApiError(Exception):
    def __init__(self, message, status=502):
        super().__init__(message)
        self.status = status


def api_get(request, path):
    try:
        response = requests.get(f"{API_URL}{path}", cookies=request.COOKIES, timeout=(3, 10))
    except requests.RequestException:
        raise ApiError("Serviço indisponível.", 502)
    if not response.ok:
        raise ApiError(f"A API respondeu {response.status_code}.", response.status_code)
    try:
        return response.json()
    except ValueError:
        raise ApiError("Resposta inválida da API.", 502)


def api_list(request, path, optional=False):
    """Lista devolvida pela API. Com optional=True, uma falha dá lista vazia."""
    try:
        data = api_get(request, path)
    except ApiError:
        if optional:
            return []
        raise
    if isinstance(data, dict):
        for key in ("data", "result", "items"):
            if isinstance(data.get(key), list):
                data = data[key]
                break
        else:
            return []
    items = data if isinstance(data, list) else []
    return [unwrap(item) if isinstance(item, dict) and len(item) == 1 else item for item in items]


def pick(item, *names, default=None):
    """A API pode devolver camelCase ou snake_case."""
    for name in names:
        if isinstance(item, dict) and item.get(name) is not None:
            return item[name]
    return default


def unwrap(data):
    """A API pode devolver o objeto direto, dentro de uma lista ou dentro de 'data'/'user'."""
    if isinstance(data, list):
        return unwrap(data[0]) if data else {}
    if isinstance(data, dict):
        for key in ("data", "user", "client", "result"):
            if isinstance(data.get(key), (dict, list)):
                return unwrap(data[key])
    return data


def as_int(value):
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def api_json(view):
    def wrapper(request, *args, **kwargs):
        if request.method != "GET":
            return JsonResponse({"error": "GET required"}, status=405)
        try:
            return JsonResponse(view(request, *args, **kwargs), safe=False)
        except ApiError as error:
            return JsonResponse({"error": str(error)}, status=error.status)

    return wrapper


ACCOUNT_STATUS = {"active": "Ativo", "verification": "Por verificar", "inactive": "Inativo"}


def users_by_id(request):
    # Só se guardam campos seguros: a API também devolve dados que nunca vão para o browser
    return {
        as_int(pick(user, "userId", "user_id")): {
            "name": pick(user, "name", default=""),
            "email": pick(user, "email", default=""),
            "contactInfo": pick(user, "contactInfo", "contact_info", default=""),
            "status": ACCOUNT_STATUS.get(pick(user, "accountStatus", "account_status", "account_state"), "Por verificar"),
        }
        for user in api_list(request, "users", optional=True)
    }


def order_clients(request):
    return {as_int(pick(order, "workOrderId", "work_order_id")): as_int(pick(order, "clientId", "client_id"))
            for order in api_list(request, "work-orders", optional=True)}


@api_json
def clients_list(request):
    users = users_by_id(request)
    jobs = {}
    for client_id in order_clients(request).values():
        jobs[client_id] = jobs.get(client_id, 0) + 1
    clients = []
    for client in api_list(request, "clients"):
        client_id = as_int(pick(client, "clientId", "client_id"))
        user = users.get(as_int(pick(client, "userId", "user_id")), {})
        clients.append({
            "id": client_id,
            "userId": as_int(pick(client, "userId", "user_id")),
            "name": user.get("name") or f"Cliente {client_id}",
            "email": user.get("email", ""),
            "phone": user.get("contactInfo", ""),
            "nif": pick(client, "nif", default=""),
            "address": pick(client, "address", default=""),
            "status": user.get("status", "Por verificar"),
            "jobs": jobs.get(client_id, 0),
        })
    return clients


@api_json
def catalogs_list(request):
    stage_items = api_list(request, "stages", optional=True)
    stage_names = {as_int(pick(s, "stageId", "stage_id")): pick(s, "name", default="") for s in stage_items}
    indexes = api_list(request, "stage-indexes", optional=True)
    work_types = []
    for item in api_list(request, "work-types"):
        type_id = as_int(pick(item, "workTypeId", "work_type_id"))
        linked = sorted((i for i in indexes if as_int(pick(i, "workTypeId", "work_type_id")) == type_id),
                        key=lambda i: as_int(pick(i, "stageIndexId", "stage_index_id")) or 0)
        stages = [stage_names.get(as_int(pick(i, "stageId", "stage_id")), "") for i in linked]
        if not stages:
            stages = [pick(st, "name", default="")
                      for st in api_list(request, f"work-types/{type_id}/stages", optional=True)]
        work_types.append({
            "id": type_id,
            "name": pick(item, "name", default=""),
            "description": pick(item, "description", default=""),
            "stages": [name for name in stages if name],
        })
    return {
        "Tipos de trabalho": work_types,
        "Etapas": [{"id": sid, "name": name,
                    "description": pick(st, "description", default="")}
                   for st in stage_items
                   for sid, name in [(as_int(pick(st, "stageId", "stage_id")), pick(st, "name", default=""))]],
        "Materiais": [{"id": as_int(pick(m, "materialId", "material_id")),
                       "name": pick(m, "name", "materialName", "material_name", default=""), "description": ""}
                      for m in api_list(request, "materials", optional=True)],
        "Cores": [{"id": as_int(pick(c, "colorId", "color_id")),
                   "name": pick(c, "name", "colorName", "color_name", default=""), "description": ""}
                  for c in api_list(request, "colors", optional=True)],
    }


@api_json
def dashboard_data(request, user_id):
    me = unwrap(api_get(request, f"users/{user_id}"))
    account_type = pick(me, "accountType", "account_type", default="")
    users = users_by_id(request)
    client_names = {}
    for client in api_list(request, "clients", optional=True):
        client_names[as_int(pick(client, "clientId", "client_id"))] = users.get(
            as_int(pick(client, "userId", "user_id")), {}).get("name", "")

    types = {as_int(pick(t, "workTypeId", "work_type_id")): pick(t, "name", default="")
             for t in api_list(request, "work-types", optional=True)}
    stages = {as_int(pick(s, "stageId", "stage_id")): pick(s, "name", default="")
              for s in api_list(request, "stages", optional=True)}
    workers = {as_int(pick(w, "workerId", "worker_id")): as_int(pick(w, "userId", "user_id"))
               for w in api_list(request, "workers", optional=True)}

    # Etapa em curso de cada trabalho: o último registo ainda sem fim
    current_stage, working_users = {}, {}
    for record in api_list(request, "stage-records", optional=True):
        if pick(record, "endDateTime", "end_date_time"):
            continue
        work_id = as_int(pick(record, "workId", "work_id"))
        current_stage[work_id] = stages.get(as_int(pick(record, "stageId", "stage_id")), "")
        worker_user = workers.get(as_int(pick(record, "workerId", "worker_id")))
        if worker_user is not None:
            working_users.setdefault(work_id, set()).add(worker_user)

    works_by_order = {}
    for work in api_list(request, "works", optional=True):
        work_id = as_int(pick(work, "workId", "work_id"))
        works_by_order.setdefault(as_int(pick(work, "workOrderId", "work_order_id")), []).append({
            "id": work_id,
            "type": types.get(as_int(pick(work, "workTypeId", "work_type_id")), ""),
            "status": pick(work, "status", default=""),
            "stage": current_stage.get(work_id, ""),
            "workers": sorted(working_users.get(work_id, [])),
        })

    own_client = None
    if account_type == "client":
        own = api_get(request, f"clients/byUserId/{user_id}")
        own = own[0] if isinstance(own, list) and own else own
        own_client = as_int(pick(own, "clientId", "client_id"))

    orders = []
    for order in api_list(request, "work-orders"):
        order_id = as_int(pick(order, "workOrderId", "work_order_id"))
        client_id = as_int(pick(order, "clientId", "client_id"))
        if own_client is not None and client_id != own_client:
            continue
        orders.append({
            "id": order_id,
            "patient": pick(order, "patientExternalId", "patient_external_id", "patientId", "patient_id", default=""),
            "client": client_names.get(client_id) or f"Cliente {client_id}",
            "appointment": pick(order, "nextAppointmentDate", "next_appointment_date", default=""),
            "created": pick(order, "creationDateTime", "creation_date_time", default=""),
            "works": works_by_order.get(order_id, []),
        })

    activity = []
    for log in api_list(request, "logs", optional=True)[-4:][::-1]:
        activity.append({
            "time": pick(log, "time", default=""),
            "table": pick(log, "tableName", "table_name", default=""),
            "recordId": pick(log, "recordId", "record_id"),
            "action": pick(log, "action", default=""),
        })

    return {"name": pick(me, "name", default=""), "accountType": account_type,
            "userId": as_int(user_id), "orders": orders, "activity": activity}


@api_json
def me(request, user_id):
    user = unwrap(api_get(request, f"users/{user_id}"))
    return {"name": pick(user, "name", default=""), "accountType": pick(user, "accountType", "account_type", default="")}


# --------------------------------------------------------------------------
# Adicionar e editar clientes
# --------------------------------------------------------------------------

STATUS_TO_API = {"Ativo": "active", "Por verificar": "verification", "Inativo": "inactive"}


def api_send(request, method, path, body=None):
    try:
        response = requests.request(method, f"{API_URL}{path}", json=body,
                                    cookies=request.COOKIES, timeout=(3, 15))
    except requests.RequestException:
        raise ApiError("Serviço indisponível.", 502)
    try:
        data = response.json()
    except ValueError:
        data = {}
    if not response.ok:
        message = data.get("message") or data.get("error") if isinstance(data, dict) else None
        raise ApiError(message or f"A API respondeu {response.status_code} em {method} {path}: {response.text[:160]}", response.status_code)
    return data


def read_body(request):
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        raise ApiError("JSON inválido.", 400)
    if not isinstance(data, dict):
        raise ApiError("Esperava-se um objeto JSON.", 400)
    return data


def api_write(view):
    def wrapper(request, *args, **kwargs):
        if request.method != "POST":
            return JsonResponse({"error": "POST required"}, status=405)
        try:
            return JsonResponse(view(request, *args, **kwargs), safe=False)
        except ApiError as error:
            return JsonResponse({"error": str(error)}, status=error.status)

    return wrapper


def client_role_id(request):
    # 1) papel com nome de cliente; 2) o papel que já têm as contas de cliente existentes
    roles = api_list(request, "roles", optional=True)
    for role in roles:
        name = str(pick(role, "name", "roleName", "role_name", default="")).strip().lower()
        if name in ("cliente", "client", "clientes", "clients"):
            role_id = as_int(pick(role, "roleId", "role_id", "id"))
            if role_id is not None:
                return role_id
    for user in api_list(request, "users", optional=True):
        if pick(user, "accountType", "account_type") == "client":
            role_id = as_int(pick(user, "roleId", "role_id"))
            if role_id is not None:
                return role_id
    names = ", ".join(str(pick(role, "name", "roleName", "role_name", default="?")) for role in roles) or "nenhum"
    raise ApiError(f"Não foi encontrado um papel para clientes na API (papéis existentes: {names}).", 502)


def text(data, key):
    value = data.get(key)
    return value.strip() if isinstance(value, str) else ""


@api_write
def client_create(request):
    data = read_body(request)
    name, email, password, nif = text(data, "name"), text(data, "email"), data.get("password") or "", text(data, "nif")
    if not name or not email or not nif or len(password) < 6:
        raise ApiError("Preencha nome, email, NIF e uma palavra-passe com pelo menos 6 caracteres.", 400)
    status = STATUS_TO_API.get(text(data, "status"), "verification")

    def find_user_id():
        for user in api_list(request, "users", optional=True):
            if str(pick(user, "email", default="")).strip().lower() == email.lower():
                return as_int(pick(user, "userId", "user_id", "id"))
        return None

    user_id = find_user_id()
    reused = user_id is not None
    if reused:
        # conta já existente (por exemplo de uma tentativa anterior que falhou a meio)
        if any(as_int(pick(c, "userId", "user_id")) == user_id for c in api_list(request, "clients", optional=True)):
            raise ApiError("Já existe um cliente com este email.", 409)
    else:
        created = unwrap(api_send(request, "POST", "users", {
            "name": name, "password": password, "email": email, "accountStatus": status,
            "accountType": "client", "contactInfo": text(data, "phone"), "roleId": client_role_id(request),
        }))
        user_id = as_int(pick(created, "userId", "user_id", "id")) or find_user_id()
        if user_id is None:
            raise ApiError("A API não devolveu o utilizador criado.", 502)
    try:
        api_send(request, "POST", "clients", {"userId": user_id, "nif": nif, "address": text(data, "address")})
    except ApiError:
        if not reused:
            try:  # não deixar uma conta sem cliente
                api_send(request, "DELETE", f"users/{user_id}")
            except ApiError:
                pass
        raise
    return {"ok": True}


@api_write
def client_update(request, client_id):
    data = read_body(request)
    name, email, nif = text(data, "name"), text(data, "email"), text(data, "nif")
    if not name or not email or not nif:
        raise ApiError("Preencha nome, email e NIF.", 400)
    client = unwrap(api_get(request, f"clients/{client_id}"))
    user_id = as_int(pick(client, "userId", "user_id"))
    if user_id is None:
        raise ApiError("Cliente não encontrado.", 404)
    api_send(request, "PATCH", f"users/{user_id}", {
        "name": name, "email": email, "contactInfo": text(data, "phone"),
        "accountStatus": STATUS_TO_API.get(text(data, "status"), "verification"),
    })
    api_send(request, "PATCH", f"clients/{client_id}", {"userId": user_id, "nif": nif, "address": text(data, "address")})
    return {"ok": True}


# --------------------------------------------------------------------------
# Catálogos: novo registo e editar
# --------------------------------------------------------------------------

CATALOG_PATHS = {"Tipos de trabalho": "work-types", "Etapas": "stages", "Materiais": "materials", "Cores": "colors"}


ID_KEYS = {"work-types": ("workTypeId", "work_type_id"), "stages": ("stageId", "stage_id"),
           "materials": ("materialId", "material_id"), "colors": ("colorId", "color_id"),
           "stage-indexes": ("stageIndexId", "stage_index_id")}


_last_stage_index_id = 0


def next_stage_index_id():
    """Como o servidor não lista as ligações, usa-se um número crescente baseado na hora."""
    global _last_stage_index_id
    _last_stage_index_id = max(_last_stage_index_id + 1, int(time.time()))
    return _last_stage_index_id


def next_id(request, path):
    """A API pede o número do novo registo: usa-se o maior existente + 1."""
    camel, snake = ID_KEYS[path]
    used = [as_int(pick(item, camel, snake)) or 0 for item in api_list(request, path, optional=True)]
    return max(used, default=0) + 1


@api_write
def catalog_save(request):
    data = read_body(request)
    catalogue = data.get("catalogue")
    path = CATALOG_PATHS.get(catalogue)
    name, description = text(data, "name"), text(data, "description")
    if path is None:
        raise ApiError("Catálogo desconhecido.", 400)
    if not name:
        raise ApiError("O nome é obrigatório.", 400)
    if catalogue == "Etapas" and not description:
        raise ApiError("A descrição é obrigatória.", 400)
    body = {"name": name}
    if catalogue in ("Tipos de trabalho", "Etapas"):
        body["description"] = description
    record_id = as_int(data.get("id"))
    creating = record_id is None
    id_key = ID_KEYS[path][0]
    if record_id is None:
        record_id = next_id(request, path)
        api_send(request, "POST", path, {id_key: record_id, **body})
    else:
        api_send(request, "PATCH", f"{path}/{record_id}", {id_key: record_id, **body})

    if catalogue == "Tipos de trabalho":
        stages = [str(stage) for stage in (data.get("stages") or [])]
        if not stages:
            raise ApiError("Adicione pelo menos uma etapa de produção.", 400)
        if record_id is None:  # a API não devolveu o id: procurar pelo nome
            for item in api_list(request, "work-types", optional=True):
                if pick(item, "name") == name:
                    record_id = as_int(pick(item, "workTypeId", "work_type_id"))
        if record_id is None:
            raise ApiError("A API não devolveu o tipo de trabalho criado.", 502)
        ids = {pick(st, "name"): as_int(pick(st, "stageId", "stage_id"))
               for st in api_list(request, "stages", optional=True)}
        wanted = [ids[stage] for stage in stages if ids.get(stage) is not None]
        # O servidor só deixa CRIAR ligações (POST /stage-indexes): não as lista nem as apaga.
        # Por isso só se ligam as etapas quando o tipo é novo (ou se pedir "linkStages").
        if creating or data.get("linkStages"):
            for stage_id in wanted:
                api_send(request, "POST", "stage-indexes",
                         {"stageIndexId": next_stage_index_id(), "workTypeId": record_id, "stageId": stage_id})
    return {"ok": True, "id": record_id}


# --------------------------------------------------------------------------
# Notificações: notas novas nos trabalhos
# --------------------------------------------------------------------------

@api_json
def notifications(request, user_id):
    """Notas mais recentes. O cliente só vê as públicas dos seus trabalhos;
    a equipa vê as notas escritas por outras pessoas."""
    me_user = unwrap(api_get(request, f"users/{user_id}"))
    account_type = pick(me_user, "accountType", "account_type", default="")
    me_id = as_int(user_id)
    allowed_works = None
    if account_type == "client":
        own = unwrap(api_get(request, f"clients/byUserId/{user_id}"))
        own_client = as_int(pick(own, "clientId", "client_id"))
        orders = {oid for oid, cid in order_clients(request).items() if cid == own_client}
        allowed_works = {as_int(pick(w, "workId", "work_id")) for w in api_list(request, "works", optional=True)
                         if as_int(pick(w, "workOrderId", "work_order_id")) in orders}
    users = users_by_id(request)
    items = []
    for note in api_list(request, "notes", optional=True):
        author = as_int(pick(note, "userId", "user_id"))
        work_id = as_int(pick(note, "workId", "work_id"))
        if author == me_id:
            continue
        if allowed_works is not None and (work_id not in allowed_works or not pick(note, "isPublic", "is_public")):
            continue
        items.append({
            "id": as_int(pick(note, "noteId", "note_id")),
            "workId": work_id,
            "author": users.get(author, {}).get("name", "Laboratório"),
            "content": pick(note, "content", default=""),
            "time": pick(note, "creationDateTime", "creation_date_time", default=""),
        })
    items.sort(key=lambda item: item["time"] or "", reverse=True)
    return items[:15]

