import { Button, PageHeading } from "../backoffice/componentes";
import { type Role, type View, type Order } from "../backoffice/dados";

export default function Dashboard({
  role,
  orders,
  onNavigate,
  onOpen,
  onOpenList,
  onAccept,
}: {
  role: Role;
  orders: Order[];
  onNavigate: (view: View) => void;
  onOpen: (id: string) => void;
  onOpenList: (status?: string) => void;
  onAccept: (id: string) => void;
}) {
  const pendingOrders = orders.filter((order) => order.status === "Por aprovar");
  const collaborator = role === "Colaborador";
  const client = role === "Cliente";
  const myOrders = orders.filter((order) => order.assignee === "Marta Silva" || order.subWorks?.some((work) => work.assignee === "Marta Silva"));
  const priorityOrders = client ? orders.filter((order) => order.client === "Clínica Exemplo") : orders;
  const all = "Todos os estados";
  const metrics: [string, string, string, string][] = client
    ? [
        ["3", "Trabalhos ativos", "A acompanhar", all],
        ["1", "A aguardar aprovação", "Consulta já indicada", "Por aprovar"],
        ["1", "Pronto para entrega", "Concluído", "Concluído"],
        ["2", "Novas mensagens", "Desde ontem", all],
      ]
    : collaborator
      ? [
          ["4", "Disponíveis", "Para assumir", "Por aprovar"],
          ["3", "Atribuídos a mim", "Em produção", "Em produção"],
          ["2", "Consultas próximas", "Nas próximas 48h", all],
          ["12", "Concluídos", "Este mês", "Concluído"],
        ]
      : [
          ["18", "Trabalhos ativos", "+3 esta semana", all],
          [String(pendingOrders.length), "Por aceitar", "Requerem revisão", "Por aprovar"],
          ["11", "Em produção", "6 colaboradores", "Em produção"],
          ["3", "Consultas prioritárias", "Nas próximas 48h", all],
        ];

  return (
    <>
      <PageHeading
        eyebrow="DIA 7 · AGOSTO 2026"
        title={client ? "Bom dia, Clínica Exemplo" : "Bom dia, Marta"}
        description={
          collaborator
            ? "Acompanhe as suas tarefas e mantenha a produção em movimento."
            : client
              ? "Acompanhe o progresso dos seus pedidos ao laboratório."
              : "Aqui está o ponto de situação do laboratório hoje."
        }
        action={
          <Button onClick={() => onNavigate(client ? "create" : collaborator ? "orders" : "create")}>
            {client ? "Pedir trabalho" : collaborator ? "Ver produção" : "+ Novo trabalho"}
          </Button>
        }
      />

      <section className="metric-grid" aria-label="Indicadores">
        {metrics.map(([value, label, helper, target], index) => (
          <button type="button" className={`metric-card metric-card--link ${index === 2 ? "metric-card--accent" : ""}`} key={label} onClick={() => onOpenList(target)} aria-label={`${label}: ${value}. Abrir lista de trabalhos`}>
            <div className="metric-card__top"><span>{label}</span><i /></div>
            <strong>{value}</strong>
            <small>{helper}</small>
          </button>
        ))}
      </section>

      {!client && (
        <section className="panel panel--large accept-jobs">
          <div className="panel__heading">
            <div>
              <span className="eyebrow">POR ACEITAR</span>
              <h2>Trabalhos a aguardar aceitação</h2>
            </div>
            <Button variant="ghost" onClick={() => onOpenList("Por aprovar")}>Ver mais →</Button>
          </div>
          <div className="accept-list">
            {pendingOrders.length === 0 && <p className="empty-note">Não existem trabalhos a aguardar aceitação.</p>}
            {pendingOrders.slice(0, 3).map((order) => (
              <div className="accept-row" key={order.id}>
                <span className="priority-row__main">
                  <strong>{order.id} · {order.patient}</strong>
                  <small>{order.client} · {order.type}</small>
                </span>
                <span className="priority-row__date">
                  <small>Próxima consulta</small>
                  <strong>{order.appointment}</strong>
                </span>
                <span className="accept-row__actions">
                  <Button variant="ghost" onClick={() => onOpen(order.id)}>Ver detalhe</Button>
                  <Button onClick={() => onAccept(order.id)}>Aceitar</Button>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {role === "Administrador" && (
        <section className="panel panel--large my-jobs">
          <div className="panel__heading">
            <div>
              <span className="eyebrow">MINHA FILA</span>
              <h2>Os meus trabalhos</h2>
            </div>
            <span className="progress-label">{myOrders.length} atribuídos a mim</span>
          </div>
          <div className="priority-list">
            {myOrders.length === 0 && <p className="empty-note">Não tem trabalhos atribuídos neste momento.</p>}
            {myOrders.map((order) => (
              <button className="priority-row" key={order.id} onClick={() => onOpen(order.id)}>
                <span className={`appointment-marker appointment-marker--${order.urgency}`} />
                <span className="priority-row__main">
                  <strong>{order.id} · {order.patient}</strong>
                  <small>{order.client} · {order.type}</small>
                </span>
                <span className="priority-row__stage">{client ? (order.status === "Concluído" ? "Concluído" : "Em curso") : order.stage}</span>
                <span className="priority-row__date">
                  <small>Próxima consulta</small>
                  <strong>{order.appointment}</strong>
                </span>
                <span className="chevron">→</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="dashboard-grid">
        <section className="panel panel--large">
          <div className="panel__heading">
            <div>
              <span className="eyebrow">{collaborator ? "MINHA FILA" : "PRIORIDADE"}</span>
              <h2>{collaborator ? "Trabalhos atribuídos a mim" : client ? "Trabalhos recentes" : "Consultas a acompanhar"}</h2>
            </div>
            <Button variant="ghost" onClick={() => onOpenList()}>Ver mais →</Button>
          </div>
          <div className="priority-list">
            {priorityOrders.slice(0, 3).map((order) => (
              <button className="priority-row" key={order.id} onClick={() => onOpen(order.id)}>
                <span className={`appointment-marker appointment-marker--${order.urgency}`} />
                <span className="priority-row__main">
                  <strong>{order.id} · {order.patient}</strong>
                  <small>{order.client} · {order.type}</small>
                </span>
                <span className="priority-row__stage">{client ? (order.status === "Concluído" ? "Concluído" : "Em curso") : order.stage}</span>
                <span className="priority-row__date">
                  <small>Próxima consulta</small>
                  <strong>{order.appointment}</strong>
                </span>
                <span className="chevron">→</span>
              </button>
            ))}
          </div>
        </section>

        <aside className="panel activity-panel">
          <div className="panel__heading">
            <div>
              <span className="eyebrow">EM DIRETO</span>
              <h2>Atividade recente</h2>
            </div>
          </div>
          <div className="activity-list">
            <div className="activity"><span className="activity__avatar">RC</span><p><strong>Rui Costa</strong> iniciou Acabamento em <b>ID-001</b><small>Há 18 minutos</small></p></div>
            <div className="activity"><span className="activity__avatar">AL</span><p><strong>Ana Lopes</strong> adicionou 3 fotografias<small>Há 42 minutos</small></p></div>
            <div className="activity"><span className="activity__avatar activity__avatar--gold">CE</span><p><strong>Clínica Exemplo</strong> enviou uma mensagem<small>Há 1 hora</small></p></div>
          </div>
        </aside>
      </div>
    </>
  );
}
