import Layout from "../components/backoffice/Layout";
import "./Dashboard.css";

type Order = {
  id: string;
  patient: string;
  client: string;
  type: string;
  stage: string;
  appointment: string;
};

type Props = {
  email: string;
  today: string;
  summary: { label: string; value: number; detail: string; dark?: boolean }[];
  pending: Order[];
  watch: Order[];
  activity: { actor: string; text: string; when: string }[];
};

function Heading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="ui-section-heading sectionHeading">
      <div>
        <span className="ui-eyebrow">{eyebrow}</span>
        <h2 className="ui-section-title">{title}</h2>
      </div>
    </div>
  );
}

export default function DashboardView({ email, today, summary, pending, watch, activity }: Props) {
  return (
    <Layout email={email}>
          <div className="dashboard">
            <header className="pageHeader">
              <div className="pageIntro">
                <span className="ui-eyebrow">{today}</span>
                <h1>Visão geral</h1>
                <p>Aqui está o ponto de situação do laboratório hoje.</p>
              </div>
            </header>

            <section className="summaryGrid" aria-label="Resumo do laboratório">
              {summary.map((item) => (
                <article className={`summaryCard ui-card ${item.dark ? "summaryCardDark" : ""}`} key={item.label}>
                  <h2 className="summaryLabel">{item.label}</h2>
                  <div className="summaryValueLine">
                    <strong className="summaryValue">{item.value}</strong>
                  </div>
                  <p className="summaryDetail">{item.detail}</p>
                </article>
              ))}
            </section>

            <section className="ui-card sectionCard">
              <Heading eyebrow="Por aceitar" title="Trabalhos a aguardar aceitação" />
              {pending.map((order) => (
                <article className="pendingRow" key={order.id}>
                  <div className="workIdentity">
                    <span className="workId">{order.id}</span>
                    <strong>{order.patient}</strong>
                  </div>
                  <div className="workMeta">
                    <span className="fieldLabel">Clínica</span>
                    <span>{order.client}</span>
                  </div>
                  <div className="workMeta">
                    <span className="fieldLabel">Tipo de trabalho</span>
                    <span>{order.type}</span>
                  </div>
                  <div className="workMeta">
                    <span className="fieldLabel">Próxima consulta</span>
                    <span>{order.appointment}</span>
                  </div>
                </article>
              ))}
            </section>

            <div className="contentGrid">
              <section className="ui-card sectionCard">
                <Heading eyebrow="Prioridade" title="Consultas a acompanhar" />
                <ul className="priorityList">
                  {watch.map((order) => (
                    <li className="priorityItem" key={order.id}>
                      <div className="priorityTopline">
                        <strong>{order.patient}</strong>
                        <span className="appointment">{order.appointment}</span>
                      </div>
                      <span className="workClinic">{order.client}</span>
                      <div className="priorityMeta">
                        <span>{order.type}</span>
                        <span className="stageBadge">{order.stage}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="ui-card sectionCard">
                <Heading eyebrow="Em direto" title="Atividade recente" />
                <ul className="activityList">
                  {activity.map((item) => (
                    <li className="activityItem" key={item.text}>
                      <span className="activityAvatar" aria-hidden="true">
                        {item.actor.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="activityCopy">
                        <p>
                          <strong>{item.actor}</strong> {item.text}
                        </p>
                        <span className="activityTime">{item.when}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
    </Layout>
  );
}
