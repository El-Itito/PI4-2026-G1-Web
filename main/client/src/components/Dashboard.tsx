import { PageHeading } from "./Ui";
import { useApi } from "./useApi";

interface DashboardProps {
    accountType: unknown;
    userId: unknown;
}

interface Work {
    id: number;
    type: string;
    status: string;
    stage: string;
    workers: number[];
}

interface Order {
    id: number;
    patient: string;
    client: string;
    appointment: string;
    created: string;
    works: Work[];
}

interface Activity {
    time: string;
    table: string;
    recordId: number | null;
    action: string;
}

interface DashboardData {
    name: string;
    accountType: string;
    userId: number;
    orders: Order[];
    activity: Activity[];
}

const HOUR = 3_600_000;
const PRIORITY_HOURS = 48;
const SOON_HOURS = 72;

function orderStatus(order: Order) {
    const works = order.works;
    if (works.length > 0 && works.every((work) => work.status === "Concluído")) return "Concluído";
    if (works.some((work) => work.status === "Em produção")) return "Em produção";
    if (works.some((work) => work.status === "Em espera")) return "Em espera";
    return "Por aprovar";
}

function orderCode(order: Order) {
    return `ID-${String(order.id).padStart(3, "0")}`;
}

function appointmentTime(order: Order) {
    const time = new Date(order.appointment).getTime();
    return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
}

function formatAppointment(order: Order) {
    const date = new Date(order.appointment);
    return Number.isNaN(date.getTime()) ? "Sem data" : date.toLocaleDateString("pt-PT");
}

function urgencyOf(order: Order, now: number) {
    const hours = (appointmentTime(order) - now) / HOUR;
    return hours < 0 ? "overdue" : hours <= SOON_HOURS ? "soon" : "ok";
}

function typesOf(order: Order) {
    return order.works.map((work) => work.type).filter(Boolean).join(" · ");
}

function currentStage(order: Order) {
    const open = order.works.find((work) => work.status !== "Concluído") ?? order.works[0];
    return open?.stage || open?.status || "";
}

function relativeTime(iso: string, now: number) {
    const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
    if (Number.isNaN(minutes)) return "";
    if (minutes < 60) return `Há ${minutes} minutos`;
    if (minutes < 60 * 24) return `Há ${Math.round(minutes / 60)} horas`;
    return `Há ${Math.round(minutes / (60 * 24))} dias`;
}

const ACTION_VERBS: Record<string, string> = { I: "criado", U: "atualizado", D: "eliminado" };

function OrderRow({ order, now, client }: { order: Order; now: number; client: boolean }) {
    const status = orderStatus(order);
    return (
        <div className="priority-row">
            <span className={`appointment-marker appointment-marker--${urgencyOf(order, now)}`} />
            <span className="priority-row__main">
                <strong>{orderCode(order)} · {order.patient}</strong>
                <small>{order.client} · {typesOf(order)}</small>
            </span>
            <span className="priority-row__stage">{client ? (status === "Concluído" ? "Concluído" : "Em curso") : currentStage(order)}</span>
            <span className="priority-row__date">
                <small>Próxima consulta</small>
                <strong>{formatAppointment(order)}</strong>
            </span>
        </div>
    );
}

export default function Dashboard({ accountType, userId }: DashboardProps) {
    const { data, error, retry } = useApi<DashboardData>(
        `/backoffice/api/dashboard/${encodeURIComponent(String(userId))}/`,
        "Não foi possível carregar a visão geral.",
    );

    if (accountType !== "admin" && accountType !== "worker" && accountType !== "client") {
        return <p>Tipo de conta não reconhecido.</p>;
    }

    if (error) {
        return (
            <section role="alert">
                <p>{error}</p>
                <button type="button" onClick={retry}>Tentar novamente</button>
            </section>
        );
    }

    if (data === null) {
        return <p role="status">A carregar a visão geral…</p>;
    }

    const now = Date.now();
    const client = accountType === "client";
    const collaborator = accountType === "worker";
    const byAppointment = (a: Order, b: Order) => appointmentTime(a) - appointmentTime(b);
    const open = data.orders.filter((order) => orderStatus(order) !== "Concluído");
    const pending = data.orders.filter((order) => orderStatus(order) === "Por aprovar").sort(byAppointment);
    const inProduction = data.orders.filter((order) => orderStatus(order) === "Em produção");
    const done = data.orders.filter((order) => orderStatus(order) === "Concluído");
    const priority = open.filter((order) => {
        const hours = (appointmentTime(order) - now) / HOUR;
        return hours >= 0 && hours <= PRIORITY_HOURS;
    });
    const workerIds = new Set(
        inProduction.flatMap((order) => order.works.flatMap((work) => work.workers)),
    );
    const createdThisWeek = data.orders.filter((order) => now - new Date(order.created).getTime() <= 7 * 24 * HOUR).length;
    const mine = data.orders
        .filter((order) => order.works.some((work) => work.status !== "Concluído" && work.workers.includes(data.userId)))
        .sort(byAppointment);

    const metrics: [number, string, string][] = client
        ? [
            [open.length, "Trabalhos ativos", "A acompanhar"],
            [pending.length, "A aguardar aprovação", "Consulta já indicada"],
            [done.length, "Pronto para entrega", "Concluído"],
        ]
        : collaborator
            ? [
                [pending.length, "Disponíveis", "Para assumir"],
                [mine.length, "Atribuídos a mim", "Em produção"],
                [priority.length, "Consultas próximas", "Nas próximas 48h"],
                [done.length, "Concluídos", "Produção terminada"],
            ]
            : [
                [open.length, "Trabalhos ativos", `+${createdThisWeek} esta semana`],
                [pending.length, "Por aceitar", "Requerem revisão"],
                [inProduction.length, "Em produção", `${workerIds.size} colaboradores`],
                [priority.length, "Consultas prioritárias", "Nas próximas 48h"],
            ];

    const today = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", year: "numeric" })
        .format(new Date(now)).toLocaleUpperCase("pt-PT").replace(" DE ", " · ").replace(" DE ", " ");
    const hour = new Date(now).getHours();
    const greeting = hour < 13 ? "Bom dia" : hour < 20 ? "Boa tarde" : "Boa noite";
    const listed = client ? data.orders : collaborator ? mine : open;

    return (
        <>
            <PageHeading
                eyebrow={`DIA ${today}`}
                title={`${greeting}, ${client ? data.name : data.name.split(" ")[0]}`}
                description={
                    collaborator
                        ? "Acompanhe as suas tarefas e mantenha a produção em movimento."
                        : client
                            ? "Acompanhe o progresso dos seus pedidos ao laboratório."
                            : "Aqui está o ponto de situação do laboratório hoje."
                }
            />

            <section className="metric-grid" aria-label="Indicadores">
                {metrics.map(([value, label, helper], index) => (
                    <div className={`metric-card ${index === 2 ? "metric-card--accent" : ""}`} key={label}>
                        <div className="metric-card__top"><span>{label}</span><i /></div>
                        <strong>{value}</strong>
                        <small>{helper}</small>
                    </div>
                ))}
            </section>

            {!client && (
                <section className="panel panel--large accept-jobs">
                    <div className="panel__heading">
                        <div>
                            <span className="eyebrow">POR ACEITAR</span>
                            <h2>Trabalhos a aguardar aceitação</h2>
                        </div>
                    </div>
                    <div className="accept-list">
                        {pending.length === 0 && <p className="empty-note">Não existem trabalhos a aguardar aceitação.</p>}
                        {pending.slice(0, 3).map((order) => (
                            <div className="accept-row" key={order.id}>
                                <span className="priority-row__main">
                                    <strong>{orderCode(order)} · {order.patient}</strong>
                                    <small>{order.client} · {typesOf(order)}</small>
                                </span>
                                <span className="priority-row__date">
                                    <small>Próxima consulta</small>
                                    <strong>{formatAppointment(order)}</strong>
                                </span>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {accountType === "admin" && (
                <section className="panel panel--large my-jobs">
                    <div className="panel__heading">
                        <div>
                            <span className="eyebrow">MINHA FILA</span>
                            <h2>Os meus trabalhos</h2>
                        </div>
                        <span className="progress-label">{mine.length} atribuídos a mim</span>
                    </div>
                    <div className="priority-list">
                        {mine.length === 0 && <p className="empty-note">Não tem trabalhos atribuídos neste momento.</p>}
                        {mine.map((order) => <OrderRow key={order.id} order={order} now={now} client={false} />)}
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
                    </div>
                    <div className="priority-list">
                        {listed.length === 0 && <p className="empty-note">Não existem trabalhos para mostrar.</p>}
                        {[...listed].sort(byAppointment).slice(0, 3).map((order) => (
                            <OrderRow key={order.id} order={order} now={now} client={client} />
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
                        {data.activity.length === 0 && <p className="empty-note">Ainda não há atividade registada.</p>}
                        {data.activity.map((item, index) => (
                            <div className="activity" key={index}>
                                <span className="activity__avatar">{item.table.slice(0, 2).toUpperCase()}</span>
                                <p>
                                    Registo {ACTION_VERBS[item.action] ?? "alterado"} em <b>{item.table} #{item.recordId}</b>
                                    <small>{relativeTime(item.time, now)}</small>
                                </p>
                            </div>
                        ))}
                    </div>
                </aside>
            </div>
        </>
    );
}
