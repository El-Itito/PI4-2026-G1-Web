import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useNow } from "@/lib/trabalhos/clock";
import { acceptOrder, useTrabalhos } from "@/lib/trabalhos/store";
import { formatAppointment, formatDate, urgencyOf } from "@/lib/trabalhos/seed";
import { StatusBadge } from "@/pages/admin/trabalhos/TrabalhoUi";
import { workTypes } from "@/lib/trabalhos/catalog";
import { can, visibleOrders } from "@/lib/trabalhos/permissions";
import { useSession } from "@/lib/trabalhos/session";
import "./Trabalhos.css";

const statuses = [
  "Por aprovar",
  "Em produção",
  "Em espera",
  "Concluído",
];

function AcceptInline({ order, session }) {
  const [open, setOpen] = useState(false);
  const [deadline, setDeadline] = useState("");
  const [error, setError] = useState("");
  const today = new Date().toISOString().slice(0, 10);

  if (!open) {
    return (
      <button
        className="works-accept-button"
        onClick={() => {
          const day = new Date(new Date(order.appointmentAt).getTime() - 86400_000)
            .toISOString()
            .slice(0, 10);
          setDeadline(day < today ? today : day);
          setError("");
          setOpen(true);
        }}
      >
        Aceitar trabalho
      </button>
    );
  }

  return (
    <div className="works-accept-form">
      <label>
        <small>Prazo de execução *</small>
        <input
          type="date"
          value={deadline}
          min={today}
          aria-invalid={Boolean(error)}
          onChange={(event) => {
            setDeadline(event.target.value);
            setError("");
          }}
        />
      </label>
      <button className="works-accept-cancel" onClick={() => setOpen(false)}>
        Cancelar
      </button>
      <button
        className="works-accept-button"
        onClick={() => {
          const result = acceptOrder(order.id, deadline, session);
          if (!result.ok) setError(result.error);
        }}
      >
        Confirmar
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export default function Trabalhos() {
  const data = useTrabalhos();
  const now = useNow();
  const session = useSession();
  const isClient = session.role === "Cliente";
  const initialStatus = useSearchParams()?.get("estado");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(
    statuses.find((status) => status === initialStatus) ?? "Todos os estados",
  );
  const [typeFilter, setTypeFilter] = useState("Todos os tipos");
  const [natureFilter, setNatureFilter] = useState("Todas as naturezas");
  const [clientFilter, setClientFilter] = useState("Todos os clientes");
  const [sortBy, setSortBy] = useState("appointment");
  const [expanded, setExpanded] = useState(["ID-001"]);
  const orders = useMemo(() => visibleOrders(session, data?.orders ?? []), [data, session]);

  const filteredOrders = useMemo(() => {
    const time = (iso) => (iso ? new Date(iso).getTime() : Number.POSITIVE_INFINITY);
    const sorted = [...orders].sort((a, b) =>
      sortBy === "deadline"
        ? time(a.deadline) - time(b.deadline) || time(a.appointmentAt) - time(b.appointmentAt)
        : time(a.appointmentAt) - time(b.appointmentAt),
    );
    return sorted.filter((order) => {
      const searchText =
        `${order.id} ${order.client} ${order.patient} ${order.dentist} ${order.subWorks.map((work) => work.type).join(" ")}`.toLowerCase();

      const matchesSearch = searchText.includes(search.toLowerCase());
      const matchesStatus =
        statusFilter === "Todos os estados" || order.status === statusFilter;
      const matchesType =
        typeFilter === "Todos os tipos" ||
        order.subWorks.some((work) => work.type === typeFilter);
      const matchesNature =
        natureFilter === "Todas as naturezas" || order.nature === natureFilter;
      const matchesClient =
        clientFilter === "Todos os clientes" || order.client === clientFilter;

      return matchesSearch && matchesStatus && matchesType && matchesNature && matchesClient;
    });
  }, [orders, search, statusFilter, typeFilter, natureFilter, clientFilter, sortBy]);

  const toggleOrder = (id) => {
    setExpanded((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id],
    );
  };

  if (!data || now === null) {
    return (
      <div className="works-page" aria-busy="true">
        <header className="works-header">
          <div>
            <span className="works-eyebrow">GESTÃO DO LABORATÓRIO</span>
            <h1>Trabalhos</h1>
            <p>A carregar os trabalhos…</p>
          </div>
        </header>
      </div>
    );
  }

  return (
    <div className="works-page">
      <header className="works-header">
        <div>
          <span className="works-eyebrow">GESTÃO DO LABORATÓRIO</span>
          <h1>{isClient ? "Meus trabalhos" : "Trabalhos"}</h1>
          <p>
            {isClient
              ? "Acompanhe os pedidos que enviou ao laboratório."
              : "Consulta e gestão de todos os trabalhos do laboratório."}
          </p>
        </div>

        {can(session.role, "order.create") && (
          <Link className="works-primary-button" href="/trabalhos/novo">
            <span>＋</span> {isClient ? "Pedir trabalho" : "Novo trabalho"}
          </Link>
        )}
      </header>

      <section className="works-summary">
        <div className="works-summary-card">
          <span>Total de trabalhos</span>
          <strong>{orders.length}</strong>
          <small>Registos existentes</small>
        </div>

        <div className="works-summary-card">
          <span>Por aprovar</span>
          <strong>
            {orders.filter((order) => order.status === "Por aprovar").length}
          </strong>
          <small>Aguardam aceitação</small>
        </div>

        <div className="works-summary-card works-summary-card--dark">
          <span>Em produção</span>
          <strong>
            {orders.filter((order) => order.status === "Em produção").length}
          </strong>
          <small>Em execução</small>
        </div>

        <div className="works-summary-card">
          <span>Concluídos</span>
          <strong>
            {orders.filter((order) => order.status === "Concluído").length}
          </strong>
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

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
        >
          <option>Todos os estados</option>
          {statuses.map((status) => (
            <option key={status}>{status}</option>
          ))}
        </select>

        <select
          aria-label="Tipo de trabalho"
          value={typeFilter}
          onChange={(event) => setTypeFilter(event.target.value)}
        >
          <option>Todos os tipos</option>
          {workTypes.map((type) => (
            <option key={type}>{type}</option>
          ))}
        </select>

        <select
          aria-label="Natureza"
          value={natureFilter}
          onChange={(event) => setNatureFilter(event.target.value)}
        >
          <option>Todas as naturezas</option>
          <option>Digital</option>
          <option>Físico</option>
        </select>

        {!isClient && (
          <select
            aria-label="Cliente"
            value={clientFilter}
            onChange={(event) => setClientFilter(event.target.value)}
          >
            <option>Todos os clientes</option>
            {data.clients.map((item) => item.name).map((client) => (
              <option key={client}>{client}</option>
            ))}
          </select>
        )}

        <select
          aria-label="Ordenar por"
          value={sortBy}
          onChange={(event) => setSortBy(event.target.value)}
        >
          <option value="appointment">Ordenar: próxima consulta</option>
          <option value="deadline">Ordenar: data limite</option>
        </select>
      </section>

      <div className="works-results">
        <strong>{filteredOrders.length} trabalhos encontrados</strong>
        <span>{sortBy === "deadline" ? "Ordenados pela data limite" : "Ordenados pela próxima consulta"}</span>
      </div>

      <section className="works-list">
        <div className="works-table-heading">
          <span>Pedido</span>
          <span>Cliente / Paciente</span>
          <span>Trabalhos incluídos</span>
          <span>Estado</span>
          <span>Próxima consulta</span>
          <span></span>
        </div>

        {filteredOrders.map((order) => {
          const isExpanded = expanded.includes(order.id);
          const urgency = urgencyOf(order, now);
          const completed = order.subWorks.filter(
            (work) => work.status === "Concluído",
          ).length;

          return (
            <article className="works-order" key={order.id}>
              <button
                className="works-order-main"
                onClick={() => toggleOrder(order.id)}
                aria-expanded={isExpanded}
              >
                <span className="works-order-id">
                  <i className={`works-marker works-marker--${urgency}`} />
                  <strong>{order.id}</strong>
                  <small>{formatDate(order.createdAt)}</small>
                </span>

                <span className="works-order-client">
                  <strong>{order.client}</strong>
                  <small>{order.patient}</small>
                  <small>{order.dentist}</small>
                </span>

                <span className="works-order-types">
                  <strong>
                    {order.subWorks.length}{" "}
                    {order.subWorks.length === 1 ? "trabalho" : "trabalhos"}
                  </strong>
                  <small>
                    {order.subWorks.map((work) => work.type).join(" · ")}
                  </small>
                </span>

                <span className="works-order-status">
                  <StatusBadge status={order.status} simple={isClient} />
                  <small>
                    {completed} de {order.subWorks.length} concluídos
                  </small>
                </span>

                <span className="works-order-appointment">
                  <strong>{formatAppointment(order.appointmentAt, new Date(now))}</strong>
                  {order.deadline && (
                    <small>Limite {formatDate(order.deadline)}</small>
                  )}
                  <small
                    className={
                      urgency === "overdue" ? "works-overdue" : ""
                    }
                  >
                    {urgency === "overdue"
                      ? "Necessário reagendar"
                      : urgency === "soon"
                        ? "Consulta próxima"
                        : "Tempo disponível"}
                  </small>
                </span>

                <span className="works-chevron">
                  {isExpanded ? "⌃" : "⌄"}
                </span>
              </button>

              {isExpanded && (
                <div className="works-subworks">
                  {order.subWorks.map((work, index) => (
                    <div className="works-subwork" key={work.id}>
                      <span className="works-subwork-letter">
                        {String.fromCharCode(65 + index)}
                      </span>

                      <div>
                        <strong>{work.type}</strong>
                        <small>
                          Dentes {work.teeth.join(", ") || "—"} ·{" "}
                          {work.material}
                        </small>
                      </div>

                      <StatusBadge status={work.status} simple={isClient} />

                      {!isClient && (
                        <div>
                          <small>Etapa atual</small>
                          <strong>{work.stage}</strong>
                        </div>
                      )}

                      {!isClient && (
                        <div>
                          <small>Responsável</small>
                          <strong>{work.assignee}</strong>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="works-order-footer">
                <Link className="works-detail-link" href={`/trabalhos/${order.id}`}>
                  Ver detalhe →
                </Link>
                {order.status === "Por aprovar" && can(session.role, "order.accept") && (
                  <AcceptInline order={order} session={session} />
                )}
              </div>
            </article>
          );
        })}

        {filteredOrders.length === 0 && (
          <div className="works-empty">
            <strong>Nenhum trabalho encontrado</strong>
            <p>Experimenta alterar a pesquisa ou os filtros.</p>
          </div>
        )}
      </section>
    </div>
  );
}
