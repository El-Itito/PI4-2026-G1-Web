import { useMemo } from "react";
import { Button, StatusBadge, PageHeading } from "../backoffice/componentes";
import { type Role, type Order, subWorksForOrder } from "../backoffice/dados";

export default function Orders({
  role,
  orders,
  search,
  setSearch,
  statusFilter,
  setStatusFilter,
  onOpen,
  onCreate,
}: {
  role: Role;
  orders: Order[];
  search: string;
  setSearch: (value: string) => void;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  onOpen: (id: string) => void;
  onCreate: () => void;
}) {
  const filtered = useMemo(
    () =>
      orders.filter((order) => {
        const matchesSearch = `${order.id} ${order.client} ${order.patient} ${order.type}`.toLowerCase().includes(search.toLowerCase());
        const matchesStatus = statusFilter === "Todos os estados" || order.status === statusFilter;
        const matchesClient = role !== "Cliente" || order.client === "Clínica Exemplo";
        return matchesSearch && matchesStatus && matchesClient;
      }),
    [orders, search, statusFilter, role],
  );

  return (
    <>
      <PageHeading
        eyebrow={role === "Colaborador" ? "PRODUÇÃO" : "GESTÃO"}
        title={role === "Cliente" ? "Meus trabalhos" : "Trabalhos"}
        description={`${filtered.length} trabalhos · Ordenados pela próxima consulta`}
        action={role !== "Colaborador" ? <Button onClick={onCreate}>+ {role === "Cliente" ? "Pedir trabalho" : "Novo trabalho"}</Button> : undefined}
      />
      <section className="filter-bar">
        <label className="search-field">
          <span>⌕</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar por ID, cliente ou paciente…" />
        </label>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option>Todos os estados</option>
          <option>Por aprovar</option>
          <option>Em produção</option>
          <option>Em espera</option>
          <option>Concluído</option>
        </select>
        <select><option>Todos os tipos</option><option>Digital</option><option>Físico</option></select>
        <Button variant="secondary">Mais filtros</Button>
      </section>

      <section className="orders-table">
        <div className="orders-table__head">
          <span>Pedido</span><span>Cliente / Paciente</span><span>Trabalhos incluídos</span><span>Estado geral</span><span>Progresso</span><span>Próxima consulta ↓</span><span />
        </div>
        {filtered.map((order) => {
          const works = subWorksForOrder(order);
          const completed = works.filter((work) => work.status === "Concluído").length;
          const active = works.filter((work) => work.status === "Em produção").length;
          return (
            <div className="order-group" key={order.id}>
              <button className="order-row" onClick={() => onOpen(order.id)}>
                <span className="order-id"><i className={`appointment-marker appointment-marker--${order.urgency}`} /><strong>{order.id}</strong><small>{order.created}</small></span>
                <span><strong>{order.client}</strong><small>{order.patient} · {order.dentist}</small></span>
                <span><strong>{works.length} {works.length === 1 ? "trabalho" : "trabalhos"}</strong><small>{works.map((work) => work.type).join(" · ")}</small></span>
                <span><StatusBadge status={order.status} simple={role === "Cliente"} /></span>
                <span><strong>{completed} de {works.length} concluído{works.length === 1 ? "" : "s"}</strong><small>{role === "Cliente" ? (completed === works.length ? "Concluído" : "Em curso") : active ? `${active} em produção` : completed === works.length ? "Produção concluída" : "A aguardar início"}</small></span>
                <span className={order.urgency === "overdue" ? "text-danger" : ""}><strong>{order.appointment}</strong><small>{order.urgency === "overdue" ? "Necessário reagendar" : order.urgency === "soon" ? "Consulta em 3 dias" : "Tempo disponível"}</small></span>
                <span className="row-action">→</span>
              </button>
              <div className="order-subworks">
                {works.map((work, index) => (
                  <div className="order-subwork" key={work.id}>
                    <span className="order-subwork__index">{String.fromCharCode(65 + index)}</span>
                    <span><strong>{work.type}</strong><small>Dentes {work.teeth.join(", ") || "—"} · {work.material}</small></span>
                    <StatusBadge status={work.status} simple={role === "Cliente"} />
                    {role !== "Cliente" && <span><small>Etapa atual</small><strong>{work.stage}</strong></span>}
                    {role !== "Cliente" && <span><small>Responsável</small><strong>{work.assignee}</strong></span>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && <div className="empty-state"><strong>Nenhum trabalho encontrado</strong><p>Altere a pesquisa ou os filtros aplicados.</p></div>}
      </section>
    </>
  );
}
