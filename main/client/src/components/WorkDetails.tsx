import type { Order } from "./Orders";

interface WorkDetailsProps {
  order: Order;
  onBack: () => void;
}

export default function WorkDetails({ order, onBack }: WorkDetailsProps) {
  const works = order.subWorks ?? [];

  return (
    <section>
      <button className="back-link" type="button" onClick={onBack}>
        ← Voltar aos trabalhos
      </button>
      <header className="detail-hero">
        <div>
          <div className="detail-hero__meta">
            <span>{order.id}</span>
            <span>{order.created}</span>
          </div>
          <h1>{order.patient}</h1>
          <p>{order.client}{order.dentist ? ` · ${order.dentist}` : ""}</p>
        </div>
        <div className={`appointment-box ${order.urgency === "overdue" ? "appointment-box--overdue" : ""}`}>
          <span>Próxima consulta</span>
          <strong>{order.appointment}</strong>
        </div>
      </header>

      <div className="detail-grid">
        <section className="panel info-card">
          <div className="section-title">
            <span className="eyebrow">PEDIDO</span>
            <h2>Detalhes do pedido</h2>
          </div>
          <dl className="data-grid">
            <div><dt>Cliente</dt><dd>{order.client}</dd></div>
            <div><dt>Paciente</dt><dd>{order.patient}</dd></div>
            <div><dt>Dentista</dt><dd>{order.dentist || "—"}</dd></div>
            <div><dt>Natureza</dt><dd>{order.nature}</dd></div>
            <div><dt>Estado</dt><dd>{order.status}</dd></div>
            <div><dt>Etapa atual</dt><dd>{order.stage}</dd></div>
            <div><dt>Responsável</dt><dd>{order.assignee}</dd></div>
            <div><dt>Data de criação</dt><dd>{order.created}</dd></div>
          </dl>
        </section>

        <section className="panel odontogram-card">
          <div className="section-title">
            <span className="eyebrow">PRESCRIÇÃO</span>
            <h2>Trabalhos incluídos</h2>
          </div>
          {works.map((work, index) => (
            <article className="physical-materials-detail" key={work.id}>
              <div>
                <strong>{String.fromCharCode(65 + index)}</strong>
                <span>{work.type}</span>
              </div>
              <article>
                <span>Dentes</span>
                <p>
                  <strong>{work.teeth.join(", ") || "—"}</strong>
                  <small>{work.material} · {work.color}</small>
                  <em>{work.status} · {work.stage} · {work.assignee}</em>
                </p>
              </article>
            </article>
          ))}
          {works.length === 0 && <p>Não existem trabalhos associados a este pedido.</p>}
        </section>
      </div>
    </section>
  );
}
