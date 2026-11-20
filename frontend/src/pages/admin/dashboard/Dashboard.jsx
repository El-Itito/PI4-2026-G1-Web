"use client";

import { useState } from "react";
import Link from "next/link";
import CurrentDate from "./CurrentDate";
import "./Dashboard.css";
import { useNow } from "@/lib/trabalhos/clock";
import { useTrabalhos, acceptOrder } from "@/lib/trabalhos/store";
import { can, visibleOrders } from "@/lib/trabalhos/permissions";
import { useSession } from "@/lib/trabalhos/session";
import {
  PRIORITY_HOURS,
  formatAppointment,
  formatRelative,
  initialsOf,
} from "@/lib/trabalhos/seed";

const HOUR = 3600_000;

function firstName(name) {
  return name.split(" ")[0];
}

function greeting(now) {
  const hour = Number(
    new Intl.DateTimeFormat("pt-PT", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/Lisbon" }).format(now),
  );
  if (hour < 13) return "Bom dia";
  if (hour < 20) return "Boa tarde";
  return "Boa noite";
}

function currentStage(order) {
  const open = order.subWorks.find((work) => work.status !== "Concluído") ?? order.subWorks[0];
  return open.status === "Concluído" ? "Concluído" : open.status === "Por aprovar" ? "Por aprovar" : open.stage;
}

function typesOf(order) {
  return order.subWorks.map((work) => work.type).join(" · ");
}

function buildDashboard(orders, now, user, role) {
  const open = orders.filter((order) => order.status !== "Concluído");
  const byAppointment = (a, b) => new Date(a.appointmentAt) - new Date(b.appointmentAt);
  const pending = orders.filter((order) => order.status === "Por aprovar").sort(byAppointment);
  const inProduction = orders.filter((order) => order.status === "Em produção");
  const workers = new Set(
    inProduction.flatMap((order) =>
      order.subWorks.filter((work) => work.status === "Em produção").map((work) => work.assignee),
    ),
  );
  workers.delete("Não atribuído");
  const createdThisWeek = orders.filter((order) => now - new Date(order.createdAt) <= 7 * 24 * HOUR).length;
  const priority = open.filter((order) => {
    const diff = new Date(order.appointmentAt) - now;
    return diff >= 0 && diff <= PRIORITY_HOURS * HOUR;
  });

  const summary = [
    { label: "Trabalhos ativos", value: String(open.length), detail: `${createdThisWeek} criados esta semana` },
    {
      label: role === "Administrador" ? "Por aceitar" : "A aguardar aprovação",
      value: String(pending.length),
      detail: pending.length ? (role === "Administrador" ? "Requerem revisão" : "Ainda não aceites") : "Nada pendente",
    },
    {
      label: "Em produção",
      value: String(workers.size),
      suffix: workers.size === 1 ? "colaborador" : "colaboradores",
      detail: `${inProduction.length} ${inProduction.length === 1 ? "trabalho" : "trabalhos"} a decorrer`,
      dark: true,
    },
    { label: "Consultas prioritárias", value: String(priority.length), detail: `Nas próximas ${PRIORITY_HOURS}h` },
  ];

  const mine = orders
    .flatMap((order) =>
      order.subWorks
        .filter((work) => work.assignee === user && work.status !== "Concluído")
        .map((work) => ({ order, work })),
    )
    .sort((a, b) => byAppointment(a.order, b.order));

  const watch = [...open].sort(byAppointment).slice(0, 3);

  return { summary, pending, mine, watch };
}

function SectionHeading({ eyebrow, title, action, count }) {
  return (
    <div className="ui-section-heading sectionHeading">
      <div>
        <span className="ui-eyebrow">{eyebrow}</span>
        <h2 className="ui-section-title">{title}</h2>
      </div>
      {action ? (
        <Link className="ui-link" href={action.href}>
          {action.label} <span aria-hidden="true">→</span>
        </Link>
      ) : count ? (
        <span className="sectionCount">{count}</span>
      ) : null}
    </div>
  );
}

function SummaryCards({ summary }) {
  return (
    <section className="summaryGrid" aria-label="Resumo do laboratório">
      {summary.map((item) => (
        <article
          className={`summaryCard ui-card ${item.dark ? "summaryCardDark" : ""}`}
          key={item.label}
        >
          <h2 className="summaryLabel">{item.label}</h2>
          <div className="summaryValueLine">
            <strong className="summaryValue">{item.value}</strong>
            {item.suffix ? <span className="summarySuffix">{item.suffix}</span> : null}
          </div>
          <p className="summaryDetail">{item.detail}</p>
        </article>
      ))}
    </section>
  );
}

function PendingRow({ order, now, session }) {
  const [accepting, setAccepting] = useState(false);
  const [deadline, setDeadline] = useState("");
  const [error, setError] = useState("");
  const today = new Date(now).toISOString().slice(0, 10);

  const startAccepting = () => {
    const suggested = new Date(new Date(order.appointmentAt).getTime() - 24 * HOUR).toISOString().slice(0, 10);
    setDeadline(suggested < today ? today : suggested);
    setError("");
    setAccepting(true);
  };

  const confirm = () => {
    const result = acceptOrder(order.id, deadline, session);
    if (!result.ok) setError(result.error);
  };

  return (
    <article className="pendingRow" aria-labelledby="pending-title">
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
        <span>{typesOf(order)}</span>
      </div>
      <div className="workMeta">
        <span className="fieldLabel">Próxima consulta</span>
        <span>{formatAppointment(order.appointmentAt, new Date(now))}</span>
      </div>
      {accepting ? (
        <div className="pendingActions acceptForm">
          <label className="acceptField">
            <span className="fieldLabel">Prazo de execução *</span>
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
          <button className="ui-button ui-button-secondary" type="button" onClick={() => setAccepting(false)}>
            Cancelar
          </button>
          <button className="ui-button ui-button-primary" type="button" onClick={confirm}>
            Confirmar
          </button>
          {error ? <p className="acceptError" role="alert">{error}</p> : null}
        </div>
      ) : (
        <div className="pendingActions">
          <Link className="ui-button ui-button-secondary" href={`/trabalhos/${order.id}`}>
            Ver detalhe
          </Link>
          <button className="ui-button ui-button-primary" type="button" onClick={startAccepting}>
            Aceitar
          </button>
        </div>
      )}
    </article>
  );
}

function PendingAcceptance({ pending, now, session }) {
  return (
    <section className="ui-card sectionCard" aria-labelledby="pending-title">
      <SectionHeading
        eyebrow="Por aceitar"
        title="Trabalhos a aguardar aceitação"
        action={{ label: "Ver mais", href: "/trabalhos?estado=Por aprovar" }}
      />
      {pending.length === 0 ? (
        <p className="emptyNote">Não há trabalhos a aguardar aceitação.</p>
      ) : (
        pending.slice(0, 3).map((order) => <PendingRow key={order.id} order={order} now={now} session={session} />)
      )}
    </section>
  );
}

function MyWork({ mine, now }) {
  return (
    <section className="ui-card sectionCard" aria-label="Os meus trabalhos">
      <SectionHeading
        eyebrow="Minha fila"
        title="Os meus trabalhos"
        count={`${mine.length} atribuído${mine.length === 1 ? "" : "s"} a mim`}
      />
      {mine.length === 0 ? (
        <p className="emptyNote">Não tem trabalhos atribuídos neste momento.</p>
      ) : (
        <ul className="workList">
          {mine.map(({ order, work }) => (
            <li className="workListItem" key={work.id}>
              <Link
                className="workListLink"
                href={`/trabalhos/${order.id}`}
                aria-label={`Ver trabalho ${order.id}, ${order.patient}`}
              >
                <span className="workListIdentity">
                  <span className="workId">{order.id}</span>
                  <strong>{order.patient}</strong>
                  <span className="workClinic">{order.client}</span>
                </span>
                <span className="workListDetails">
                  <span>{work.type}</span>
                  <span className="stageBadge">{work.status === "Em espera" ? "Em espera" : work.stage}</span>
                  <span className="appointment">{formatAppointment(order.appointmentAt, new Date(now))}</span>
                </span>
                <span className="rowArrow" aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PriorityAppointments({ watch, now }) {
  return (
    <section className="ui-card sectionCard" aria-label="Consultas a acompanhar">
      <SectionHeading
        eyebrow="Prioridade"
        title="Consultas a acompanhar"
        action={{ label: "Ver mais", href: "/trabalhos" }}
      />
      {watch.length === 0 ? (
        <p className="emptyNote">Não há consultas a acompanhar.</p>
      ) : (
        <ul className="priorityList">
          {watch.map((order) => (
            <li className="priorityItem" key={order.id}>
              <div className="priorityTopline">
                <strong>
                  <Link href={`/trabalhos/${order.id}`}>{order.patient}</Link>
                </strong>
                <span className="appointment">{formatAppointment(order.appointmentAt, new Date(now))}</span>
              </div>
              <span className="workClinic">{order.client}</span>
              <div className="priorityMeta">
                <span>{typesOf(order)}</span>
                <span className="stageBadge">{currentStage(order)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RecentActivity({ activity, now }) {
  return (
    <section className="ui-card sectionCard" aria-label="Atividade recente">
      <SectionHeading eyebrow="Em direto" title="Atividade recente" />
      {activity.length === 0 ? (
        <p className="emptyNote">Ainda não há atividade registada.</p>
      ) : (
        <ul className="activityList">
          {activity.slice(0, 4).map((item) => (
            <li className="activityItem" key={item.id}>
              <span className="activityAvatar" aria-hidden="true">
                {initialsOf(item.actor)}
              </span>
              <div className="activityCopy">
                <p>
                  <strong>{item.actor}</strong> {item.text}
                  {item.orderId ? (
                    <>
                      {" "}
                      <Link href={`/trabalhos/${item.orderId}`}>
                        <strong>{item.orderId}</strong>
                      </Link>
                    </>
                  ) : null}
                </p>
                <time className="activityTime" dateTime={item.at}>
                  {formatRelative(item.at, now)}
                </time>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Dashboard() {
  const data = useTrabalhos();
  const now = useNow();
  const session = useSession();

  if (!data || now === null) {
    return (
      <div className="dashboard" aria-busy="true">
        <header className="pageHeader">
          <div className="pageIntro">
            <CurrentDate />
            <h1>Olá, {firstName(session.user)}</h1>
            <p>A carregar o ponto de situação do laboratório…</p>
          </div>
        </header>
      </div>
    );
  }

  const orders = visibleOrders(session, data.orders);
  const { summary, pending, mine, watch } = buildDashboard(orders, now, session.user, session.role);
  const isClient = session.role === "Cliente";
  const visibleActivity = isClient
    ? data.activity.filter((item) => orders.some((order) => order.id === item.orderId))
    : data.activity;

  return (
    <div className="dashboard">
      <header className="pageHeader">
        <div className="pageIntro">
          <CurrentDate />
          <h1>{greeting(now)}, {firstName(session.user)}</h1>
          <p>Aqui está o ponto de situação do laboratório hoje.</p>
        </div>
        {can(session.role, "order.create") ? (
          <Link className="ui-button ui-button-primary" href="/trabalhos/novo">
            <span aria-hidden="true">+</span>
            {isClient ? "Pedir trabalho" : "Novo trabalho"}
          </Link>
        ) : null}
      </header>

      <SummaryCards summary={summary} />
      {can(session.role, "order.accept") ? (
        <PendingAcceptance pending={pending} now={now} session={session} />
      ) : null}

      <div className="contentGrid">
        {isClient ? null : <MyWork mine={mine} now={now} />}
        <PriorityAppointments watch={watch} now={now} />
        <RecentActivity activity={visibleActivity} now={now} />
      </div>
    </div>
  );
}
