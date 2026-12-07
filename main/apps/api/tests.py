from django.test import TestCase

from apps.accounts.models import User


class ApiTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_user(email="admin@t.pt", password="segredo123", name="Admin", account_type="admin", account_status="active")

    def post(self, path, data):
        return self.client.post(path, data, content_type="application/json")

    def test_state_exige_sessao(self):
        self.assertEqual(self.client.get("/api/state").status_code, 401)

    def test_login_errado(self):
        self.assertEqual(self.post("/api/tokens", {"email": "admin@t.pt", "password": "x"}).status_code, 401)

    def test_login_e_estado(self):
        response = self.post("/api/tokens", {"email": "admin@t.pt", "password": "segredo123"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["user"]["accountType"], "admin")
        state = self.client.get("/api/state").json()
        self.assertEqual(set(state), {"version", "clients", "orders", "activity", "catalogs"})

    def test_logout_termina_sessao(self):
        self.post("/api/tokens", {"email": "admin@t.pt", "password": "segredo123"})
        self.client.post("/api/logout")
        self.assertEqual(self.client.get("/api/state").status_code, 401)


class ApiAcoesTests(TestCase):
    """Ações do frontend sobre os dados de demonstração."""

    @classmethod
    def setUpTestData(cls):
        from django.core.management import call_command

        call_command("seed_lab", demo=True, verbosity=0)

    def entrar(self, email):
        response = self.client.post("/api/tokens", {"email": email, "password": "lab12345"}, content_type="application/json")
        self.assertEqual(response.status_code, 200)

    def enviar(self, metodo, caminho, dados):
        return getattr(self.client, metodo)(caminho, dados, content_type="application/json")

    def test_ciclo_completo_de_um_trabalho(self):
        self.entrar("geral@clinicaexemplo.pt")
        novo = self.enviar("post", "/api/orders", {
            "client": "Clínica Exemplo", "dentist": "Dr. João Martins", "patient": "Teste", "patientSex": "Feminino",
            "patientAge": 30, "nature": "Digital", "appointment": "2030-01-10T10:00",
            "works": [{"type": "Coroa", "teeth": [11], "material": "Zircónia multicamada", "color": "VITA A2", "physicalMaterials": []}],
            "note": "Olá",
        })
        self.assertEqual(novo.status_code, 200, novo.content)
        order_id = novo.json()["apiId"]
        # o cliente não pode aceitar
        self.assertEqual(self.enviar("post", f"/api/orders/{order_id}/accept", {"deadline": "2031-01-01"}).status_code, 400)

        self.client.post("/api/logout")
        self.entrar("admin@lab.pt")
        aceite = self.enviar("post", f"/api/orders/{order_id}/accept", {"deadline": "2031-01-01"})
        self.assertEqual(aceite.status_code, 200, aceite.content)
        order = next(o for o in self.client.get("/api/state").json()["orders"] if o["apiId"] == order_id)
        self.assertEqual(order["status"], "Em produção")
        work_id = order["subWorks"][0]["apiId"]
        etapa = order["subWorks"][0]["stage"]

        assumido = self.enviar("post", f"/api/works/{work_id}/assume", {"stage": etapa})
        self.assertEqual(assumido.status_code, 200, assumido.content)
        nota = self.enviar("post", f"/api/orders/{order_id}/notes", {"text": "Interna", "visibility": "Interno"})
        self.assertEqual(nota.status_code, 200, nota.content)
        fim = self.enviar("post", f"/api/works/{work_id}/complete", {"kind": "finish"})
        self.assertEqual(fim.status_code, 200, fim.content)
        order = next(o for o in self.client.get("/api/state").json()["orders"] if o["apiId"] == order_id)
        self.assertEqual(order["status"], "Concluído")

    def test_criar_e_editar_cliente(self):
        self.entrar("admin@lab.pt")
        dados = {"name": "Clínica Nova", "type": "Clínica", "nif": "501964843", "email": "geral@nova.pt", "phone": "", "address": "Rua A", "status": "Ativo", "dentists": []}
        criado = self.enviar("post", "/api/clients", dados)
        self.assertEqual(criado.status_code, 200, criado.content)
        repetido = self.enviar("post", "/api/clients", dados)
        self.assertEqual(repetido.status_code, 400)
        editado = self.enviar("patch", f"/api/clients/{criado.json()['apiId']}", {**dados, "address": "Rua B"})
        self.assertEqual(editado.status_code, 200, editado.content)
        self.assertTrue(any(c["address"] == "Rua B" for c in self.client.get("/api/state").json()["clients"]))

    def test_ficheiros_e_data_prevista(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        from django.test import override_settings
        import tempfile

        self.entrar("admin@lab.pt")
        order = self.client.get("/api/state").json()["orders"][0]
        with tempfile.TemporaryDirectory() as pasta, override_settings(MEDIA_ROOT=pasta):
            ficheiro = SimpleUploadedFile("molde.stl", b"conteudo")
            resposta = self.client.post(f"/api/orders/{order['apiId']}/files", {"files": ficheiro, "category": "Ficheiro STL", "visibility": "Interno"})
            self.assertEqual(resposta.status_code, 200, resposta.content)
            novo = next(f for o in self.client.get("/api/state").json()["orders"] for f in o["files"] if f["name"] == "molde.stl")
            descarga = self.client.get(f"/api/files/{novo['apiId']}")
            self.assertEqual(b"".join(descarga.streaming_content), b"conteudo")
        work = order["subWorks"][0]
        etapa = work["sequence"][-1]
        self.assertEqual(self.enviar("post", f"/api/works/{work['apiId']}/planned", {"stage": etapa, "date": "2030-02-01"}).status_code, 200)
        atual = self.client.get("/api/state").json()["orders"][0]["subWorks"][0]
        self.assertEqual(atual["stageDates"][etapa]["planned"], "2030-02-01")

    def test_equipa_e_catalogos(self):
        self.entrar("admin@lab.pt")
        funcao = self.client.get("/api/team").json()["roles"][0]
        equipa = self.enviar("post", "/api/team", {"name": "Novo Membro", "email": "novo@lab.pt", "role": funcao})
        self.assertEqual(equipa.status_code, 200, equipa.content)
        material = self.enviar("post", "/api/catalogs", {"catalogue": "Materiais", "name": "Titânio"})
        self.assertIn("Titânio", [m["name"] for m in material.json()["Materiais"]])
        tipo = self.enviar("post", "/api/catalogs", {"catalogue": "Tipos de trabalho", "name": "Implante", "stages": ["Gesso", "Acabamento"]})
        self.assertEqual(next(t for t in tipo.json()["Tipos de trabalho"] if t["name"] == "Implante")["stages"], ["Gesso", "Acabamento"])
        funcao_nova = self.enviar("post", "/api/roles", {"name": "Técnico", "permissions": {"Trabalhos": {"modify": True}}})
        self.assertEqual(funcao_nova.status_code, 200, funcao_nova.content)
        tecnico = next(r for r in funcao_nova.json()["roles"] if r["name"] == "Técnico")
        self.assertTrue(tecnico["permissions"]["Trabalhos"]["view"])
        rui = next(u for u in funcao_nova.json()["users"] if u["email"] == "rui@lab.pt")
        atribuida = self.enviar("post", "/api/access/assign", {"changes": {str(rui["id"]): "Técnico"}})
        self.assertEqual(next(u for u in atribuida.json()["users"] if u["id"] == rui["id"])["role"], "Técnico")
        self.client.post("/api/logout")
        self.entrar("geral@clinicaexemplo.pt")
        self.assertEqual(self.client.get("/api/team").status_code, 400)
        self.assertEqual(self.client.get("/api/catalogs").status_code, 403)

    def test_dentistas_com_os_campos_do_ecra(self):
        self.entrar("admin@lab.pt")
        clientes = self.client.get("/api/state").json()["clients"]
        clinica = next(c for c in clientes if c["name"] == "Clínica Exemplo")
        self.assertTrue(clinica["dentists"])
        for dentista in clinica["dentists"]:
            self.assertEqual(set(dentista), {"id", "name", "email", "phone"})
        # editar o cliente tal como chegou não pode falhar
        resposta = self.enviar("patch", f"/api/clients/{clinica['apiId']}", clinica)
        self.assertEqual(resposta.status_code, 200, resposta.content)
