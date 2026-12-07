import { useState } from "react";
import Layout from "../components/backoffice/Layout";
import "./Trabalhos.css";

type Order = {
  id: string;
  patient: string;
  client: string;
  type: string;
  stage: string;
  status: string;
  appointment: string;
};

const statuses = ["Por aprovar", "Em produção", "Em espera", "Concluído"];
const colours: Record<string, string> = {
  "Por aprovar": "pending",
  "Em produção": "production",
  "Em espera": "waiting",
  "Concluído": "completed",
};

export default function TrabalhosView({ email, orders }: { email: string; orders: Order[] }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("Todos os estados");
  const filtered = orders.filter(
    (order) =>
      `${order.id} ${order.client} ${order.patient} ${order.type}`.toLowerCase().includes(search.toLowerCase()) &&
      (status === "Todos os estados" || order.status === status),
  );
  const count = (value: string) => orders.filter((order) => order.status === value).length;

  return (
    <Layout email={email}>
      <div className="works-page">
        <header className="works-header">
          <div>
            <span className="works-eyebrow">GESTÃO DO LABORATÓRIO</span>
            <h1>Trabalhos</h1>
            <p>Consulta de todos os trabalhos do laboratório.</p>
          </div>
        </header>

        <section className="works-summary">
          <div className="works-summary-card">
            <span>Total de trabalhos</span>
            <strong>{orders.length}</strong>
            <small>Registos existentes</small>
          </div>
          <div className="works-summary-card">
            <span>Por aprovar</span>
            <strong>{count("Por aprovar")}</strong>
            <small>Aguardam aceitação</small>
          </div>
          <div className="works-summary-card works-summary-card--dark">
            <span>Em produção</span>
            <strong>{count("Em produção")}</strong>
            <small>Em execução</small>
          </div>
          <div className="works-summary-card">
            <span>Concluídos</span>
            <strong>{count("Concluído")}</strong>
            <small>Produção terminada</small>
          </div>
        </section>

        <section className="works-filters">
          <label className="works-search">
            <span>⌕</span>
            <input
              type="search"
              placeholder="Pesquisar por ID, cliente ou paciente..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <select aria-label="Estado" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option>Todos os estados</option>
            {statuses.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </section>

        <div className="works-results">
          <strong>{filtered.length} trabalhos encontrados</strong>
        </div>

        <section className="works-list">
          <div className="works-table-heading">
            <span>Pedido</span>
            <span>Cliente / Paciente</span>
            <span>Trabalho</span>
            <span>Estado</span>
            <span>Próxima consulta</span>
            <span></span>
          </div>
          {filtered.map((order) => (
            <article className="works-order" key={order.id}>
              <div className="works-order-main">
                <span className="works-order-id">
                  <strong>{order.id}</strong>
                </span>
                <span className="works-order-client">
                  <strong>{order.client}</strong>
                  <small>{order.patient}</small>
                </span>
                <span className="works-order-types">
                  <strong>{order.type}</strong>
                  <small>{order.stage}</small>
                </span>
                <span className="works-order-status">
                  <span className={`work-status work-status--${colours[order.status]}`}>{order.status}</span>
                </span>
                <span className="works-order-appointment">
                  <strong>{order.appointment}</strong>
                </span>
              </div>
            </article>
          ))}
          {filtered.length === 0 && (
            <div className="works-empty">
              <strong>Nenhum trabalho encontrado</strong>
              <p>Experimenta alterar a pesquisa ou os filtros.</p>
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}
