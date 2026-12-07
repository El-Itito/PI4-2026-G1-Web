# Lab Catarina Domingos — BackOffice

Frontend do BackOffice do laboratório de prótese dentária, desenvolvido com Next.js e React. Inclui um dashboard em JavaScript/JSX com dados de demonstração; ainda não está ligado a backend ou base de dados.

## Iniciar em desenvolvimento

Instala as dependências e inicia o servidor:

```bash
npm install
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000) no navegador.

## Estrutura

- `src/app/`: páginas e estilos globais.
- `src/components/layout/`: layout geral da aplicação, barra lateral e barra superior.
- `src/components/dashboard/`: dashboard em JSX, componente da data atual e CSS específico da página.

## Pastas e ligação ao backend

| Pasta | Para que serve |
|---|---|
| `src/app/` | Rotas do Next.js. Cada `page.jsx` só mostra o ecrã correspondente de `src/pages/`. `app/api/` reencaminha os pedidos para o Django. |
| `src/pages/` | Os ecrãs (dashboard, trabalhos, clientes, colaboradores, materiais, login). |
| `src/components/` | Menu lateral, barra de topo e layout. |
| `src/services/` | `api.js` (pedidos), `auth.js` (sessão), `loaders.js` (carregar dados). |
| `src/lib/trabalhos/` | Regras e estado dos trabalhos no ecrã. |

Para correr são precisos dois terminais: o Django (`backend/`, porta 8000) e o frontend
(`npm run dev`). O endereço do backend pode ser mudado com a variável `API_URL`.
