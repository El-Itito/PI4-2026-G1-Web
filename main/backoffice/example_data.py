"""Dados de exemplo do BackOffice. Trocar por pedidos à API quando ela os tiver."""

ORDERS = [
    {"id": "ID-001", "patient": "Paciente #1801", "client": "Clínica Exemplo", "type": "Coroa",
     "stage": "Fresagem", "status": "Em produção", "appointment": "10/12 · 09:30"},
    {"id": "ID-002", "patient": "Paciente #1842", "client": "Clínica Santa Luzia", "type": "Coroa",
     "stage": "Por aprovar", "status": "Por aprovar", "appointment": "11/12 · 14:00"},
    {"id": "ID-003", "patient": "Paciente #1857", "client": "Consultório Dr. Vale", "type": "Goteira",
     "stage": "Acabamento", "status": "Em espera", "appointment": "15/12 · 11:15"},
]

ACTIVITY = [
    {"actor": "Marta Silva", "text": "aceitou o trabalho ID-001", "when": "há 2 horas"},
    {"actor": "Rui Costa", "text": "iniciou a fresagem do ID-001", "when": "há 1 hora"},
]


def dashboard_data():
    pending = [order for order in ORDERS if order["status"] == "Por aprovar"]
    in_production = [order for order in ORDERS if order["status"] == "Em produção"]
    return {
        "summary": [
            {"label": "Trabalhos ativos", "value": len(ORDERS), "detail": "Não concluídos"},
            {"label": "Por aceitar", "value": len(pending), "detail": "Requerem revisão"},
            {"label": "Em produção", "value": len(in_production), "detail": "A decorrer", "dark": True},
        ],
        "pending": pending,
        "watch": ORDERS,
        "activity": ACTIVITY,
    }


def orders_data():
    return {"orders": ORDERS}


def clients_data():
    def client(name, type_, nif, status, dentists):
        own = [order for order in ORDERS if order["client"] == name]
        return {"name": name, "type": type_, "nif": nif, "status": status, "dentists": dentists,
                "orders": len(own), "open": len([order for order in own if order["status"] != "Concluído"])}

    return {"clients": [
        client("Clínica Exemplo", "Clínica", "123456789", "Ativo", 2),
        client("Clínica Santa Luzia", "Clínica", "245781960", "Por verificar", 1),
        client("Consultório Dr. Vale", "Consultório", "501234560", "Ativo", 1),
    ]}


def roles_data():
    return {
        "users": [
            {"name": "Marta Silva", "email": "marta@lab.pt", "type": "Colaborador",
             "context": "Direção", "role": "Administrador", "status": "Ativo"},
            {"name": "Rui Costa", "email": "rui@lab.pt", "type": "Colaborador",
             "context": "Produção", "role": "Colaborador de laboratório", "status": "Ativo"},
            {"name": "Clínica Exemplo", "email": "geral@clinicaexemplo.pt", "type": "Cliente",
             "context": "Clínica", "role": "Cliente", "status": "Ativo"},
        ],
        "roles": [
            {"name": "Administrador", "description": "Acesso total à plataforma.", "views": 6, "edits": 6},
            {"name": "Colaborador de laboratório", "description": "Produção dos trabalhos.", "views": 4, "edits": 2},
            {"name": "Cliente", "description": "Os seus próprios pedidos.", "views": 2, "edits": 1},
        ],
    }


def catalogs_data():
    def entries(*pairs):
        return [{"name": name, "description": description} for name, description in pairs]

    return {"catalogs": {
        "Tipos de trabalho": entries(("Coroa", "Restauração unitária fixa"), ("Goteira", "Proteção ou estabilização")),
        "Etapas": entries(("Avaliação inicial", "Verificar o pedido"), ("Fresagem", "Produzir a peça"),
                          ("Acabamento", "Ajustar e polir")),
        "Materiais": entries(("Zircónia", "Cerâmica de alta resistência"), ("Acrílico", "Próteses removíveis")),
        "Cores": entries(("VITA A1", "Escala VITA"), ("VITA A2", "Escala VITA")),
    }}
