"use client";

import { useSyncExternalStore } from "react";
import { loadTrabalhos } from "@/lib/api/loaders";
import { laboratoryUsers } from "./catalog";
import { can, canEditNote, canEditOrder, canManageClients } from "./permissions";
import { aggregateStatus, newId } from "./seed";
import type {
  ActivityItem,
  ClientRecord,
  ClientStatus,
  FileRef,
  HistoryEvent,
  Note,
  Order,
  PhysicalMaterial,
  Session,
  SubWork,
  TrabalhosState,
  Visibility,
} from "./types";

/**
 * Dados do laboratório.
 *
 * As leituras vêm da API (`refreshTrabalhos`). As alterações feitas nas páginas
 * ainda só são aplicadas em memória (modo de leitura): desaparecem ao
 * recarregar, até serem ligadas aos endpoints de escrita da API.
 */
export type LoadStatus = "idle" | "loading" | "ready" | "error";
export type LoadMeta = { status: LoadStatus; error: string };

let state: TrabalhosState | null = null;
let meta: LoadMeta = { status: "idle", error: "" };
const IDLE_META: LoadMeta = { status: "idle", error: "" };
const listeners = new Set<() => void>();
let loading: Promise<void> | null = null;

function emit() {
  listeners.forEach((listener) => listener());
}

function setMeta(status: LoadStatus, error = "") {
  meta = { status, error };
  emit();
}

function commit(next: TrabalhosState) {
  state = next;
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Estado atual; só deve ser chamado depois de os dados terem carregado. */
function getSnapshot(): TrabalhosState {
  if (!state) throw new Error("Os dados ainda não foram carregados.");
  return state;
}

const getServerSnapshot = () => null;

/** `null` enquanto carrega (ou sem sessão); depois os dados da API. */
export function useTrabalhos(): TrabalhosState | null {
  return useSyncExternalStore(subscribe, () => state, getServerSnapshot);
}

/** Estado do carregamento (para mostrar erros e o botão "tentar novamente"). */
export function useTrabalhosStatus(): LoadMeta {
  return useSyncExternalStore(subscribe, () => meta, () => IDLE_META);
}

/** (Re)carrega os dados da API. Pedidos repetidos partilham o mesmo carregamento. */
export function refreshTrabalhos(): Promise<void> {
  if (loading) return loading;
  setMeta("loading");
  loading = (async () => {
    try {
      state = (await loadTrabalhos()) as TrabalhosState;
      setMeta("ready");
    } catch (error) {
      setMeta("error", error instanceof Error ? error.message : "Não foi possível carregar os dados.");
    } finally {
      loading = null;
    }
  })();
  return loading;
}

/** Esquece os dados (ao terminar a sessão). */
export function clearTrabalhos() {
  state = null;
  setMeta("idle");
}

export type ActionResult = { ok: true } | { ok: false; error: string };
type Failure = { ok: false; error: string };
const fail = (error: string): Failure => ({ ok: false, error });
const letter = (index: number) => String.fromCharCode(65 + index);
const UNASSIGNED = "Não atribuído";

function historyEvent(actor: string, text: string, isPublic = false): HistoryEvent {
  return { id: newId("H"), at: new Date().toISOString(), actor, text, public: isPublic };
}

function activityItem(actor: string, text: string, orderId?: string): ActivityItem {
  return { id: newId("A"), at: new Date().toISOString(), actor, text, orderId };
}

type Change = {
  order: Order;
  history?: HistoryEvent[];
  activity?: string;
};

/** Aplica uma alteração a um trabalho, regista histórico/atividade e grava. */
function applyToOrder(
  id: string,
  session: Session,
  update: (order: Order, now: string) => Change | Failure,
): ActionResult {
  const current = getSnapshot();
  const order = current.orders.find((item) => item.id === id);
  if (!order) return fail("Trabalho não encontrado.");
  if (session.role === "Cliente" && order.client !== session.user) return fail("Sem permissão para este trabalho.");
  const now = new Date().toISOString();
  const result = update(order, now);
  if ("ok" in result) return result;
  const next: Order = {
    ...result.order,
    status: aggregateStatus(result.order.subWorks),
    history: [...result.order.history, ...(result.history ?? [])],
  };
  if (next.status === "Concluído" && order.status !== "Concluído") {
    next.finishedAt = now;
    next.history = [...next.history, historyEvent(session.user, "Trabalho concluído", true)];
  } else if (next.status !== "Concluído") {
    next.finishedAt = undefined;
  }
  commit({
    ...current,
    orders: current.orders.map((item) => (item.id === id ? next : item)),
    activity: result.activity
      ? [activityItem(session.user, result.activity, id), ...current.activity].slice(0, 30)
      : current.activity,
  });
  return { ok: true };
}

const mapWork = (order: Order, workId: string, fn: (work: SubWork) => SubWork): Order => ({
  ...order,
  subWorks: order.subWorks.map((work) => (work.id === workId ? fn(work) : work)),
});

const closeStage = (work: SubWork, now: string): Record<string, SubWork["stageDates"][string]> => ({
  ...work.stageDates,
  [work.stage]: { ...work.stageDates[work.stage], start: work.stageDates[work.stage]?.start ?? now, end: now },
});

const brDate = (iso: string) => iso.split("-").reverse().join("/");

// ---------------------------------------------------------------- trabalhos

export type WorkInput = {
  id?: string;
  type: string;
  teeth: number[];
  material: string;
  color: string;
  physicalMaterials: PhysicalMaterial[];
};

export type OrderInput = {
  client: string;
  dentist: string;
  patient: string;
  patientSex: string;
  patientAge: number;
  nature: Order["nature"];
  /** Valor de um `datetime-local`. */
  appointment: string;
  works: WorkInput[];
  note?: string;
  files?: { name: string; size: number; category: string }[];
};

function validateInput(input: OrderInput): string | null {
  if (!input.client) return "Indique o cliente.";
  if (!input.dentist.trim()) return "Indique o médico dentista.";
  if (!input.patient.trim()) return "Indique o paciente.";
  if (!Number.isInteger(input.patientAge) || input.patientAge < 0 || input.patientAge > 120) return "Indique uma idade válida.";
  if (!input.patientSex) return "Indique o sexo do paciente.";
  if (!input.appointment || Number.isNaN(new Date(input.appointment).getTime())) return "Indique a data da próxima consulta.";
  if (input.works.length === 0) return "Adicione pelo menos um trabalho.";
  for (const work of input.works) {
    if (!work.type) return "Escolha o tipo de cada trabalho.";
    if (work.teeth.length === 0) return `Selecione pelo menos um dente em ${work.type}.`;
    if (input.nature === "Físico" && work.physicalMaterials.some((item) => !item.description.trim() || !item.shippingDate)) {
      return "Preencha a descrição e a data de envio dos materiais físicos.";
    }
  }
  return null;
}

function toWork(orderId: string, index: number, input: WorkInput, previous?: SubWork): SubWork {
  return {
    done: [],
    stageDates: {},
    status: "Por aprovar",
    stage: "Avaliação inicial",
    assignee: UNASSIGNED,
    ...previous,
    id: previous?.id ?? `${orderId}-${letter(index)}`,
    type: input.type,
    teeth: [...input.teeth].sort((a, b) => a - b),
    material: input.material,
    color: input.color,
    physicalMaterials: input.physicalMaterials,
  };
}

export type CreateResult = { ok: true; id: string } | Failure;

export function createOrder(input: OrderInput, session: Session): CreateResult {
  if (!can(session.role, "order.create")) return fail("Sem permissão para criar trabalhos.");
  const data = { ...input, client: session.role === "Cliente" ? session.user : input.client };
  const error = validateInput(data);
  if (error) return fail(error);

  const current = getSnapshot();
  const highest = current.orders.reduce((max, order) => Math.max(max, Number(order.id.replace(/\D/g, "")) || 0), 0);
  const id = `ID-${String(highest + 1).padStart(3, "0")}`;
  const now = new Date().toISOString();
  const order: Order = {
    id,
    client: data.client,
    dentist: data.dentist.trim(),
    patient: data.patient.trim(),
    patientSex: data.patientSex,
    patientAge: data.patientAge,
    nature: data.nature,
    status: "Por aprovar",
    createdAt: now,
    createdBy: session.user,
    appointmentAt: new Date(data.appointment).toISOString(),
    subWorks: data.works.map((work, index) => toWork(id, index, work)),
    history: [historyEvent(session.user, "Trabalho criado", true)],
    notes: data.note?.trim()
      ? [{ id: newId("N"), author: session.user, at: now, text: data.note.trim(), visibility: "Cliente" }]
      : [],
    files: (data.files ?? []).map((file) => ({
      id: newId("F"),
      ...file,
      visibility: "Cliente",
      uploadedBy: session.user,
      at: now,
    })),
  };
  commit({
    ...current,
    orders: [order, ...current.orders],
    activity: [activityItem(session.user, "criou o trabalho", id), ...current.activity].slice(0, 30),
  });
  return { ok: true, id };
}

export function updateOrder(id: string, input: OrderInput, session: Session): ActionResult {
  return applyToOrder(id, session, (order) => {
    if (!canEditOrder(session, order)) return fail("Sem permissão para editar este trabalho.");
    const data = { ...input, client: session.role === "Cliente" ? order.client : input.client };
    const error = validateInput(data);
    if (error) return fail(error);

    const structural = order.status === "Por aprovar";
    let subWorks: SubWork[];
    if (structural) {
      subWorks = data.works.map((work, index) =>
        toWork(order.id, index, work, order.subWorks.find((existing) => existing.id === work.id)),
      );
      // evita ids repetidos quando se removem trabalhos do meio
      const seen = new Set<string>();
      subWorks = subWorks.map((work, index) => {
        if (!seen.has(work.id)) {
          seen.add(work.id);
          return work;
        }
        const fresh = { ...work, id: `${order.id}-${letter(index + order.subWorks.length)}` };
        seen.add(fresh.id);
        return fresh;
      });
    } else {
      subWorks = order.subWorks.map((existing) => {
        const edited = data.works.find((work) => work.id === existing.id);
        return edited
          ? { ...existing, teeth: [...edited.teeth].sort((a, b) => a - b), material: edited.material, color: edited.color, physicalMaterials: edited.physicalMaterials }
          : existing;
      });
    }
    return {
      order: {
        ...order,
        client: data.client,
        dentist: data.dentist.trim(),
        patient: data.patient.trim(),
        patientSex: data.patientSex,
        patientAge: data.patientAge,
        nature: data.nature,
        appointmentAt: new Date(data.appointment).toISOString(),
        subWorks,
      },
      history: [historyEvent(session.user, "Dados do trabalho editados")],
      activity: "editou o trabalho",
    };
  });
}

export function acceptOrder(id: string, deadline: string, session: Session): ActionResult {
  if (!can(session.role, "order.accept")) return fail("Só o administrador pode aceitar trabalhos.");
  return applyToOrder(id, session, (order, now) => {
    if (order.status !== "Por aprovar") return fail("Este trabalho já foi aceite.");
    if (!deadline) return fail("Defina o prazo de execução para aceitar o trabalho.");
    if (deadline < now.slice(0, 10)) return fail("O prazo não pode estar no passado.");
    return {
      order: {
        ...order,
        acceptedAt: now,
        deadline,
        subWorks: order.subWorks.map((work) => ({
          ...work,
          status: "Em produção",
          stage: "Avaliação inicial",
        })),
      },
      history: [historyEvent(session.user, `Trabalho aceite. Prazo definido: ${brDate(deadline)}`, true)],
      activity: "aceitou o trabalho",
    };
  });
}

// ---------------------------------------------------------------- produção

export function assumeStage(orderId: string, workId: string, stage: string, session: Session): ActionResult {
  if (!can(session.role, "stage.work")) return fail("Sem permissão para assumir trabalhos.");
  return applyToOrder(orderId, session, (order, now) => {
    const work = order.subWorks.find((item) => item.id === workId);
    if (!work) return fail("Trabalho não encontrado.");
    if (order.status === "Por aprovar") return fail("O trabalho ainda não foi aceite.");
    if (work.status === "Concluído") return fail("Este trabalho já está concluído.");
    if (work.assignee !== UNASSIGNED && work.assignee !== session.user && session.role !== "Administrador") {
      return fail(`Este trabalho está atribuído a ${work.assignee}.`);
    }
    if (!stage || work.done.includes(stage)) return fail("Escolha a etapa que vai executar.");
    return {
      order: mapWork(order, workId, (item) => ({
        ...item,
        assignee: session.user,
        stage,
        status: "Em produção",
        stageDates: { ...item.stageDates, [stage]: { ...item.stageDates[stage], start: item.stageDates[stage]?.start ?? now } },
      })),
      history: [historyEvent(session.user, `Assumiu a etapa ${stage} de ${work.type}`)],
      activity: `assumiu ${stage} em`,
    };
  });
}

export type StageOutcome =
  | { kind: "next"; stage: string; assignee: string }
  | { kind: "finish" }
  | { kind: "hold"; justification: string };

export function completeStage(
  orderId: string,
  workId: string,
  outcome: StageOutcome,
  session: Session,
  note?: string,
): ActionResult {
  if (!can(session.role, "stage.work")) return fail("Sem permissão para executar etapas.");
  return applyToOrder(orderId, session, (order, now) => {
    const work = order.subWorks.find((item) => item.id === workId);
    if (!work) return fail("Trabalho não encontrado.");
    if (work.status !== "Em produção") return fail("Só é possível concluir etapas de trabalhos em produção.");
    if (work.assignee !== session.user && session.role !== "Administrador") return fail("Só o responsável pode concluir esta etapa.");

    const events: HistoryEvent[] = [];
    let updated: SubWork;
    let activity: string;
    if (outcome.kind === "hold") {
      if (!outcome.justification.trim()) return fail("Indique a justificação para colocar o trabalho em espera.");
      updated = { ...work, status: "Em espera" };
      events.push(historyEvent(session.user, `Colocou ${work.type} em espera na etapa ${work.stage}: ${outcome.justification.trim()}`));
      activity = `colocou em espera ${work.type} de`;
    } else if (outcome.kind === "finish") {
      updated = { ...work, done: [...work.done, work.stage], stageDates: closeStage(work, now), stage: "Finalizado", status: "Concluído" };
      events.push(historyEvent(session.user, `Concluiu ${work.stage} e finalizou ${work.type}`));
      activity = `concluiu ${work.type} em`;
    } else {
      if (!outcome.stage || outcome.stage === work.stage || work.done.includes(outcome.stage)) return fail("Escolha a próxima etapa.");
      if (outcome.assignee && !laboratoryUsers.includes(outcome.assignee)) return fail("Colaborador inválido.");
      const assignee = outcome.assignee || UNASSIGNED;
      const closed = closeStage(work, now);
      updated = {
        ...work,
        done: [...work.done, work.stage],
        stage: outcome.stage,
        assignee,
        status: "Em produção",
        stageDates: assignee === UNASSIGNED ? closed : { ...closed, [outcome.stage]: { ...closed[outcome.stage], start: now } },
      };
      events.push(historyEvent(session.user, `Concluiu ${work.stage}. Próxima etapa: ${outcome.stage} (${assignee})`));
      activity = `concluiu ${work.stage} em`;
    }
    const notes: Note[] = note?.trim()
      ? [{ id: newId("N"), author: session.user, at: now, text: note.trim(), visibility: "Interno", subWorkId: workId }]
      : [];
    return {
      order: { ...mapWork(order, workId, () => updated), notes: [...order.notes, ...notes] },
      history: events,
      activity,
    };
  });
}

export function resumeWork(orderId: string, workId: string, session: Session): ActionResult {
  if (!can(session.role, "stage.work")) return fail("Sem permissão para retomar trabalhos.");
  return applyToOrder(orderId, session, (order) => {
    const work = order.subWorks.find((item) => item.id === workId);
    if (!work || work.status !== "Em espera") return fail("Este trabalho não está em espera.");
    if (work.assignee !== session.user && session.role !== "Administrador") return fail("Só o responsável pode retomar este trabalho.");
    return {
      order: mapWork(order, workId, (item) => ({ ...item, status: "Em produção" })),
      history: [historyEvent(session.user, `Retomou ${work.type} na etapa ${work.stage}`)],
      activity: `retomou ${work.type} em`,
    };
  });
}

export function setPlannedDate(orderId: string, workId: string, stage: string, date: string, session: Session): ActionResult {
  if (!can(session.role, "stage.work")) return fail("Sem permissão para planear etapas.");
  return applyToOrder(orderId, session, (order) => ({
    order: mapWork(order, workId, (item) => ({
      ...item,
      stageDates: { ...item.stageDates, [stage]: { ...item.stageDates[stage], planned: date || undefined } },
    })),
  }));
}

// ---------------------------------------------------------------- notas e ficheiros

export function addNote(
  orderId: string,
  input: { text: string; visibility: Visibility; subWorkId?: string },
  session: Session,
): ActionResult {
  if (!can(session.role, "note.write")) return fail("Sem permissão para criar notas.");
  if (!input.text.trim()) return fail("Escreva o texto da nota.");
  return applyToOrder(orderId, session, (order, now) => ({
    order: {
      ...order,
      notes: [...order.notes, { id: newId("N"), author: session.user, at: now, text: input.text.trim(), visibility: input.visibility, subWorkId: input.subWorkId }],
    },
    history: [historyEvent(session.user, input.visibility === "Cliente" ? "Adicionou uma nota partilhada com o cliente" : "Adicionou uma nota interna")],
  }));
}

export function editNote(
  orderId: string,
  noteId: string,
  input: { text: string; visibility: Visibility },
  session: Session,
): ActionResult {
  if (!input.text.trim()) return fail("Escreva o texto da nota.");
  return applyToOrder(orderId, session, (order, now) => {
    const note = order.notes.find((item) => item.id === noteId);
    if (!note) return fail("Nota não encontrada.");
    if (!canEditNote(session, note.author)) return fail("Só pode editar as suas próprias notas.");
    return {
      order: {
        ...order,
        notes: order.notes.map((item) => (item.id === noteId ? { ...item, text: input.text.trim(), visibility: input.visibility, editedAt: now } : item)),
      },
      history: [historyEvent(session.user, "Editou uma nota")],
    };
  });
}

export function deleteNote(orderId: string, noteId: string, session: Session): ActionResult {
  return applyToOrder(orderId, session, (order) => {
    const note = order.notes.find((item) => item.id === noteId);
    if (!note) return fail("Nota não encontrada.");
    if (!canEditNote(session, note.author)) return fail("Só pode eliminar as suas próprias notas.");
    return {
      order: { ...order, notes: order.notes.filter((item) => item.id !== noteId) },
      history: [historyEvent(session.user, "Eliminou uma nota")],
    };
  });
}

export function addFiles(
  orderId: string,
  files: { name: string; size: number }[],
  meta: { category: string; visibility: Visibility },
  session: Session,
): ActionResult {
  if (!can(session.role, "file.upload")) return fail("Sem permissão para carregar ficheiros.");
  if (files.length === 0) return fail("Selecione pelo menos um ficheiro.");
  return applyToOrder(orderId, session, (order, now) => {
    const added: FileRef[] = files.map((file) => ({
      id: newId("F"),
      name: file.name,
      size: file.size,
      category: meta.category,
      visibility: meta.visibility,
      uploadedBy: session.user,
      at: now,
    }));
    return {
      order: { ...order, files: [...order.files, ...added] },
      history: [historyEvent(session.user, `Adicionou ${added.length === 1 ? "1 ficheiro" : `${added.length} ficheiros`}`)],
      activity: `adicionou ${added.length === 1 ? "1 ficheiro a" : `${added.length} ficheiros a`}`,
    };
  });
}

// ---------------------------------------------------------------- clientes

export type ClientInput = {
  name: string;
  type: string;
  nif: string;
  email: string;
  phone: string;
  address: string;
  status: ClientStatus;
  dentists: { id?: string; name: string; email: string; phone: string }[];
};

/** NIF português: 9 dígitos e dígito de controlo (módulo 11). */
export function isValidNif(nif: string): boolean {
  const digits = nif.replace(/\s/g, "");
  if (!/^\d{9}$/.test(digits)) return false;
  if (!/^(1|2|3|5|6|8|9|45|70|71|72|74|75|77|78|79|90|91|98|99)/.test(digits)) return false;
  const sum = digits
    .slice(0, 8)
    .split("")
    .reduce((total, digit, index) => total + Number(digit) * (9 - index), 0);
  const remainder = sum % 11;
  const check = remainder < 2 ? 0 : 11 - remainder;
  return check === Number(digits[8]);
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateClient(input: ClientInput, others: ClientRecord[]): string | null {
  const name = input.name.trim();
  const nif = input.nif.replace(/\s/g, "");
  if (!name) return "Indique o nome da entidade.";
  if (others.some((item) => item.name.toLocaleLowerCase("pt-PT") === name.toLocaleLowerCase("pt-PT"))) return "Já existe um cliente com este nome.";
  if (!isValidNif(nif)) return "O NIF não é válido.";
  if (others.some((item) => item.nif === nif)) return "Já existe um cliente com este NIF.";
  if (!emailPattern.test(input.email.trim())) return "Indique um email válido.";
  for (const dentist of input.dentists) {
    if (!dentist.name.trim()) return "Indique o nome de cada médico dentista.";
    if (dentist.email.trim() && !emailPattern.test(dentist.email.trim())) return `Email inválido para ${dentist.name.trim()}.`;
  }
  const names = input.dentists.map((dentist) => dentist.name.trim().toLocaleLowerCase("pt-PT"));
  if (new Set(names).size !== names.length) return "Há médicos dentistas repetidos.";
  return null;
}

function cleanClient(id: string, input: ClientInput): ClientRecord {
  return {
    id,
    name: input.name.trim(),
    type: input.type,
    nif: input.nif.replace(/\s/g, ""),
    email: input.email.trim(),
    phone: input.phone.trim(),
    address: input.address.trim(),
    status: input.status,
    dentists: input.dentists.map((dentist) => ({
      id: dentist.id ?? newId("D"),
      name: dentist.name.trim(),
      email: dentist.email.trim(),
      phone: dentist.phone.trim(),
    })),
  };
}

export type CreateClientResult = { ok: true; id: string } | Failure;

export function createClient(input: ClientInput, session: Session): CreateClientResult {
  if (!canManageClients(session.role)) return fail("Só o administrador gere clientes.");
  const current = getSnapshot();
  const error = validateClient(input, current.clients);
  if (error) return fail(error);
  const highest = current.clients.reduce((max, client) => Math.max(max, Number(client.id.replace(/\D/g, "")) || 0), 0);
  const client = cleanClient(`CLI-${String(highest + 1).padStart(3, "0")}`, input);
  commit({
    ...current,
    clients: [client, ...current.clients],
    activity: [activityItem(session.user, `criou o cliente ${client.name}`), ...current.activity].slice(0, 30),
  });
  return { ok: true, id: client.id };
}

export function updateClient(id: string, input: ClientInput, session: Session): ActionResult {
  if (!canManageClients(session.role)) return fail("Só o administrador gere clientes.");
  const current = getSnapshot();
  const existing = current.clients.find((item) => item.id === id);
  if (!existing) return fail("Cliente não encontrado.");
  const error = validateClient(input, current.clients.filter((item) => item.id !== id));
  if (error) return fail(error);
  const updated = cleanClient(id, input);
  commit({
    ...current,
    clients: current.clients.map((item) => (item.id === id ? updated : item)),
    // Os trabalhos referem o cliente pelo nome: mantém-nos ligados se o nome mudar.
    orders:
      existing.name === updated.name
        ? current.orders
        : current.orders.map((order) => (order.client === existing.name ? { ...order, client: updated.name } : order)),
    activity: [activityItem(session.user, `atualizou o cliente ${updated.name}`), ...current.activity].slice(0, 30),
  });
  return { ok: true };
}
