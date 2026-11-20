import type { ActivityItem, ClientRecord, HistoryEvent, Order, OrderStatus, SubWork, TrabalhosState, Urgency } from "./types";

export function aggregateStatus(works: Pick<SubWork, "status">[]): OrderStatus {
  if (works.every((w) => w.status === "Concluído")) return "Concluído";
  if (works.some((w) => w.status === "Em produção")) return "Em produção";
  if (works.some((w) => w.status === "Em espera")) return "Em espera";
  return "Por aprovar";
}

export const STORE_VERSION = 3;
export const CURRENT_USER = "Marta Silva";
export const SOON_HOURS = 72;
export const PRIORITY_HOURS = 48;

export const stageNames = [
  "Avaliação inicial",
  "Gesso",
  "Digitalização",
  "Impressão 3D",
  "CAD CAM",
  "Fresagem",
  "Montagem",
  "Acabamento",
  "Controlo de qualidade",
  "Embalamento e envio",
];

export const workTypeStages: Record<string, string[]> = {
  Coroa: ["Avaliação inicial", "Gesso", "Digitalização", "CAD CAM", "Fresagem", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
  Goteira: ["Avaliação inicial", "Digitalização", "Impressão 3D", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
  Faceta: ["Avaliação inicial", "Gesso", "Digitalização", "CAD CAM", "Fresagem", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
  "Prótese acrílica": ["Avaliação inicial", "Gesso", "Montagem", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
};

export function stagesForType(type: string): string[] {
  const match = Object.keys(workTypeStages).find((name) => type.startsWith(name));
  return match ? workTypeStages[match] : stageNames;
}

export function urgencyOf(order: Pick<Order, "status" | "appointmentAt">, now = Date.now()): Urgency {
  if (order.status === "Concluído") return "normal";
  const diff = new Date(order.appointmentAt).getTime() - now;
  if (diff < 0) return "overdue";
  if (diff <= SOON_HOURS * 3600_000) return "soon";
  return "normal";
}

const dayFormat = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "short", timeZone: "Europe/Lisbon" });
const timeFormat = new Intl.DateTimeFormat("pt-PT", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Lisbon" });
const dayKey = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(date);

/** "Amanhã · 09:00", "10 nov. · 11:00" */
export function formatAppointment(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const tomorrow = new Date(now.getTime() + 86400_000);
  const time = timeFormat.format(date);
  if (dayKey(date) === dayKey(now)) return `Hoje · ${time}`;
  if (dayKey(date) === dayKey(tomorrow)) return `Amanhã · ${time}`;
  return `${dayFormat.format(date).replace(".", "")} · ${time}`;
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("pt-PT", { timeZone: "Europe/Lisbon" }).format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return `${dayFormat.format(date).replace(".", "")} · ${timeFormat.format(date)}`;
}

export function formatRelative(iso: string, now = Date.now()): string {
  const minutes = Math.max(1, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 60) return `Há ${minutes} ${minutes === 1 ? "minuto" : "minutos"}`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Há ${hours} ${hours === 1 ? "hora" : "horas"}`;
  const days = Math.round(hours / 24);
  return `Há ${days} ${days === 1 ? "dia" : "dias"}`;
}

export function initialsOf(name: string): string {
  return name
    .replace(/^(Dr\.|Dra\.)\s*/, "")
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function sub(partial: Partial<SubWork> & Pick<SubWork, "id" | "type" | "teeth" | "material" | "color" | "status" | "stage" | "assignee">): SubWork {
  return { done: [], stageDates: {}, physicalMaterials: [], ...partial };
}

function doneBefore(type: string, stage: string): string[] {
  const sequence = stagesForType(type);
  if (stage === "Finalizado") return sequence;
  const index = sequence.indexOf(stage);
  return index > 0 ? sequence.slice(0, index) : [];
}

export function createSeed(now = Date.now()): TrabalhosState {
  const at = (hours: number) => new Date(now + hours * 3600_000).toISOString();
  const ev = (hours: number, actor: string, text: string, isPublic = false): HistoryEvent => ({ id: newId("H"), at: at(hours), actor, text, public: isPublic });
  const statusOf = aggregateStatus;

  const w1: SubWork[] = [
    sub({ id: "ID-001-A", type: "Goteira", teeth: [14, 15, 16], material: "PMMA", color: "Transparente", status: "Em produção", stage: "Acabamento", assignee: "Rui Costa", done: doneBefore("Goteira", "Acabamento") }),
    sub({ id: "ID-001-B", type: "Coroa", teeth: [26], material: "Zircónia multicamada", color: "VITA A2", status: "Em produção", stage: "CAD CAM", assignee: CURRENT_USER, done: doneBefore("Coroa", "CAD CAM") }),
  ];
  const w2: SubWork[] = [
    sub({ id: "ID-002-A", type: "Coroa", teeth: [21], material: "Zircónia multicamada", color: "VITA A1", status: "Por aprovar", stage: "Avaliação inicial", assignee: "Não atribuído" }),
  ];
  const w3: SubWork[] = [
    sub({
      id: "ID-003-A", type: "Prótese acrílica", teeth: [14, 15, 16], material: "Resina acrílica", color: "VITA A2", status: "Em espera", stage: "Montagem", assignee: CURRENT_USER,
      done: doneBefore("Prótese acrílica", "Montagem"),
      physicalMaterials: [
        { id: "MAT-001", description: "Moldes superior e inferior em silicone", shippingDate: at(-240).slice(0, 10), additionalInformation: "Enviar os moldes na caixa azul da clínica." },
        { id: "MAT-002", description: "Registo de mordida", shippingDate: at(-240).slice(0, 10), additionalInformation: "Material acondicionado em saco identificado." },
      ],
    }),
  ];
  const w4: SubWork[] = [
    sub({ id: "ID-004-A", type: "Faceta", teeth: [11, 12, 21, 22], material: "Dissilicato de lítio", color: "VITA A1", status: "Concluído", stage: "Finalizado", assignee: CURRENT_USER, done: doneBefore("Faceta", "Finalizado") }),
  ];

  const orders: Order[] = [
    { id: "ID-001", client: "Clínica Exemplo", dentist: "Dr. João Martins", patient: "Maria Antónia", patientSex: "Feminino", patientAge: 42, createdBy: "Clínica Exemplo", nature: "Digital", status: statusOf(w1), createdAt: at(-120), acceptedAt: at(-118), deadline: at(30).slice(0, 10), appointmentAt: at(44), subWorks: w1, history: [ev(-120, "Clínica Exemplo", "Trabalho criado", true), ev(-118, CURRENT_USER, "Trabalho aceite pelo laboratório", true), ev(-96, "Rui Costa", "Produção iniciada")], notes: [{ id: "N-001", author: "Rui Costa", at: at(-2), text: "A adaptação está confirmada. Avançar com polimento fino na zona cervical.", visibility: "Interno" }, { id: "N-002", author: CURRENT_USER, at: at(-70), text: "O trabalho está em produção e será acompanhado em função da próxima consulta.", visibility: "Cliente" }], files: [{ id: "F-001", name: "scan_superior_maria.stl", size: 24_800_000, category: "Ficheiro STL", visibility: "Cliente", uploadedBy: "Clínica Exemplo", at: at(-120) }, { id: "F-002", name: "fotografia_frontal.jpg", size: 2_400_000, category: "Fotografia clínica", visibility: "Interno", uploadedBy: "Ana Lopes", at: at(-100) }, { id: "F-003", name: "prescricao_clinica.pdf", size: 310_000, category: "Prescrição", visibility: "Cliente", uploadedBy: "Clínica Exemplo", at: at(-120) }] },
    { id: "ID-002", client: "Clínica Santa Luzia", dentist: "Dra. Sofia Neves", patient: "Paciente #1842", patientSex: "Masculino", patientAge: 57, createdBy: "Clínica Santa Luzia", nature: "Digital", status: statusOf(w2), createdAt: at(-48), appointmentAt: at(96), subWorks: w2, history: [ev(-48, "Clínica Santa Luzia", "Trabalho criado", true)], notes: [], files: [] },
    { id: "ID-003", client: "Consultório Dr. Vale", dentist: "Dr. Miguel Vale", patient: "Paciente #1831", patientSex: "Feminino", patientAge: 63, createdBy: "Consultório Dr. Vale", nature: "Físico", status: statusOf(w3), createdAt: at(-264), acceptedAt: at(-260), deadline: at(-30).slice(0, 10), appointmentAt: at(-24), subWorks: w3, history: [ev(-264, "Consultório Dr. Vale", "Trabalho criado", true), ev(-260, CURRENT_USER, "Trabalho aceite pelo laboratório", true), ev(-20, CURRENT_USER, "Colocado em espera: aguardar confirmação da cor pelo cliente")], notes: [], files: [] },
    { id: "ID-004", client: "Clínica Exemplo", dentist: "Dra. Carla Reis", patient: "Paciente #1829", patientSex: "Feminino", patientAge: 34, createdBy: "Clínica Exemplo", nature: "Digital", status: statusOf(w4), createdAt: at(-336), acceptedAt: at(-332), deadline: at(-60).slice(0, 10), appointmentAt: at(-50), subWorks: w4, history: [ev(-336, "Clínica Exemplo", "Trabalho criado", true), ev(-332, CURRENT_USER, "Trabalho aceite pelo laboratório", true), ev(-70, CURRENT_USER, "Trabalho concluído", true)], finishedAt: at(-70), notes: [], files: [] },
  ];

  const activity: ActivityItem[] = [
    { id: newId("A"), at: new Date(now - 18 * 60_000).toISOString(), actor: "Rui Costa", text: "iniciou Acabamento em", orderId: "ID-001" },
    { id: newId("A"), at: new Date(now - 42 * 60_000).toISOString(), actor: "Ana Lopes", text: "adicionou 3 fotografias a", orderId: "ID-001" },
    { id: newId("A"), at: new Date(now - 60 * 60_000).toISOString(), actor: "Clínica Exemplo", text: "enviou uma mensagem em", orderId: "ID-001" },
  ];

  const dentist = (name: string, email: string, phone: string) => ({ id: newId("D"), name, email, phone });
  const clients: ClientRecord[] = [
    { id: "CLI-001", name: "Clínica Exemplo", type: "Clínica", nif: "123456789", email: "geral@clinicaexemplo.pt", phone: "+351 210 100 200", address: "Av. da República, 120, Lisboa", status: "Ativo", dentists: [dentist("Dr. João Martins", "joao.martins@clinicaexemplo.pt", "+351 910 000 001"), dentist("Dra. Carla Reis", "carla.reis@clinicaexemplo.pt", "+351 910 000 002")] },
    { id: "CLI-002", name: "Clínica Santa Luzia", type: "Clínica", nif: "245781960", email: "geral@santaluzia.pt", phone: "+351 220 300 400", address: "Rua de Santa Luzia, 42, Porto", status: "Por verificar", dentists: [dentist("Dra. Sofia Neves", "sofia.neves@santaluzia.pt", "+351 910 000 003")] },
    { id: "CLI-003", name: "Consultório Dr. Vale", type: "Consultório", nif: "198524765", email: "geral@consultoriovale.pt", phone: "+351 234 500 600", address: "Praça Central, 8, Aveiro", status: "Ativo", dentists: [dentist("Dr. Miguel Vale", "miguel@consultoriovale.pt", "+351 910 000 004")] },
  ];

  return { version: STORE_VERSION, clients, orders, activity };
}
