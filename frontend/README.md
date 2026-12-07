# Lab Catarina Domingos — BackOffice

Frontend em React (JavaScript), com Vite. Liga-se ao backend Django em `../backend`.

## Iniciar

São precisos dois terminais: o Django (`backend/`, porta 8000) e o frontend:

```bash
npm install
npm run dev
```

Abre [http://localhost:3100](http://localhost:3100).

## Pastas

| Pasta | Para que serve |
|---|---|
| `src/main.jsx` | Ponto de entrada da aplicação. |
| `src/App.jsx` | Rotas: que ecrã aparece em cada endereço. |
| `src/pages/` | Os ecrãs (dashboard, trabalhos, clientes, colaboradores, materiais, login). |
| `src/components/` | Menu lateral, barra de topo e layout. |
| `src/services/` | `api.js` (pedidos), `auth.js` (sessão), `loaders.js` (carregar dados). |
| `src/lib/trabalhos/` | Regras e estado dos trabalhos no ecrã. |

Os pedidos para `/api/...` são reencaminhados para o Django (ver `vite.config.js`).
O endereço do backend pode ser mudado com a variável `API_URL` (sem `/api` no fim).
