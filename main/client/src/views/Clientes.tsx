import { useState } from "react";
import Layout from "../components/backoffice/Layout";
import "./TrabalhoDetalhe.css";
import "./Clientes.css";

type Client = {
  name: string;
  type: string;
  nif: string;
  status: string;
  orders: number;
  open: number;
  dentists: number;
};

export default function ClientesView({ email, clients }: { email: string; clients: Client[] }) {
  const [search, setSearch] = useState("");
  const filtered = clients.filter((client) =>
    `${client.name} ${client.nif}`.toLowerCase().includes(search.toLowerCase()),
  );
  const toVerify = clients.filter((client) => client.status === "Por verificar").length;

  return (
    <Layout email={email}>
      <div className="td-page">
        <header className="cl-header">
          <div>
            <span className="td-eyebrow">ADMINISTRAÇÃO</span>
            <h1>Clientes</h1>
            <p>
              {clients.length} clientes · {toVerify} por verificar
            </p>
          </div>
        </header>

        <section className="cl-filters" aria-label="Filtros">
          <label className="cl-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              placeholder="Pesquisar por nome ou NIF…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </section>

        <p className="cl-results">{filtered.length} clientes encontrados</p>

        <div className="cl-grid">
          {filtered.map((client) => (
            <article className="td-panel cl-card" key={client.nif}>
              <div className="cl-card-top">
                <span className="cl-logo" aria-hidden="true">
                  {client.name.slice(0, 2).toUpperCase()}
                </span>
                <span>{client.status}</span>
              </div>
              <h2>{client.name}</h2>
              <p>
                {client.type} · NIF {client.nif}
              </p>
              <dl className="cl-stats">
                <div><dt>Trabalhos</dt><dd>{client.orders}</dd></div>
                <div><dt>Em curso</dt><dd>{client.open}</dd></div>
                <div><dt>Médicos</dt><dd>{client.dentists}</dd></div>
              </dl>
            </article>
          ))}
        </div>
      </div>
    </Layout>
  );
}
