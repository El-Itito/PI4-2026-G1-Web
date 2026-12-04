"use client";

import { useSyncExternalStore } from "react";
import { api } from "@/services/api";
import { loadTrabalhos } from "@/services/loaders";
import { laboratoryUsers } from "./catalog";
import { can, canEditNote, canEditOrder, canManageClients } from "./permissions";
import { aggregateStatus, newId } from "./seed";

let state = null;
let meta = { status: "idle", error: "" };
const IDLE_META = { status: "idle", error: "" };
const listeners = new Set();
let loading = null;

function emit() {
  listeners.forEach((listener) => listener());
}

function setMeta(status, error = "") {
  meta = { status, error };
  emit();
}

function commit(next) {
  state = next;
  emit();
}

function subscribe(listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Estado atual; só deve ser chamado depois de os dados terem carregado. */
function getSnapshot() {
  if (!state) throw new Error("Os dados ainda não foram carregados.");
  return state;
}

const getServerSnapshot = () => null;

/** `null` enquanto carrega (ou sem sessão); depois os dados da API. */
export function useTrabalhos() {
  return useSyncExternalStore(subscribe, () => state, getServerSnapshot);
}

/** Estado do carregamento (para mostrar erros e o botão "tentar novamente"). */
export function useTrabalhosStatus() {
  return useSyncExternalStore(subscribe, () => meta, () => IDLE_META);
}

/** (Re)carrega os dados da API. Pedidos repetidos partilham o mesmo carregamento. */
export function refreshTrabalhos() {
  if (loading) return loading;
  setMeta("loading");
  loading = (async () => {
    try {
      state = (await loadTrabalhos());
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

// ------------------------------------------------------------ gravação na API
// As ações aplicam-se logo no ecrã e são enviadas ao servidor (Django) por ordem.
// Depois recarrega-se tudo do servidor: traz os ids reais e desfaz o que falhou.

let notice = "";
let queue = Promise.resolve();

export function useSyncNotice() {
  return useSyncExternalStore(subscribe, () => notice, () => "");
}

export function dismissSyncNotice() {
  notice = "";
  emit();
}

function persist(request) {
  queue = queue.then(async () => {
    try {
      await request();
    } catch (error) {
      notice = error instanceof Error ? error.message : "Não foi possível guardar a alteração.";
      emit();
    }
    try {
      state = await loadTrabalhos();
      emit();
    } catch {
      // se o recarregamento falhar, mantém o que está no ecrã
    }
  });
}

/** Envia o conteúdo dos ficheiros escolhidos (um pedido por categoria). */
async function uploadFiles(apiId, files, visibility, category) {
  const groups = new Map();
  for (const file of files) {
    if (!file.raw) continue;
    const key = file.category ?? category ?? "";
    groups.set(key, [...(groups.get(key) ?? []), file.raw]);
  }
  for (const [key, list] of groups) {
    const form = new FormData();
    list.forEach((raw) => form.append("files", raw));
    form.append("category", key);
    form.append("visibility", visibility);
    await api(`/orders/${apiId}/files`, { method: "POST", body: form });
  }
}

const digits = (id) => Number(String(id).replace(/\D/g, "")) || 0;
const orderApiId = (orderId) => {
  const order = state?.orders.find((item) => item.id === orderId);
  return order?.apiId ?? digits(orderId);
};
const workApiId = (orderId, workId) => state?.orders.find((item) => item.id === orderId)?.subWorks.find((work) => work.id === workId)?.apiId;
const workPayload = (work) => ({
  id: work.id,
  type: work.type,
  teeth: work.teeth,
  material: work.material,
  color: work.color,
  physicalMaterials: work.physicalMaterials ?? [],
});
const orderPayload = (data) => ({
  client: data.client,
  dentist: data.dentist,
  patient: data.patient,
  patientSex: data.patientSex,
  patientAge: data.patientAge,
  nature: data.nature,
  appointment: data.appointment,
  works: data.works.map(workPayload),
  note: data.note,
});

const fail = (error) => ({ ok: false, error });
const letter = (index) => String.fromCharCode(65 + index);
const UNASSIGNED = "Não atribuído";

function historyEvent(actor, text, isPublic = false) {
  return { id: newId("H"), at: new Date().toISOString(), actor, text, public: isPublic };
}

function activityItem(actor, text, orderId) {
  return { id: newId("A"), at: new Date().toISOString(), actor, text, orderId };
}

/** Aplica uma alteração a um trabalho, regista histórico/atividade e grava. */
function applyToOrder(
  id,
  session,
  update,
) {
  const current = getSnapshot();
  const order = current.orders.find((item) => item.id === id);
  if (!order) return fail("Trabalho não encontrado.");
  if (session.role === "Cliente" && order.client !== session.user) return fail("Sem permissão para este trabalho.");
  const now = new Date().toISOString();
  const result = update(order, now);
  if ("ok" in result) return result;
  const next = {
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

const mapWork = (order, workId, fn) => ({
  ...order,
  subWorks: order.subWorks.map((work) => (work.id === workId ? fn(work) : work)),
});

const closeStage = (work, now) => ({
  ...work.stageDates,
  [work.stage]: { ...work.stageDates[work.stage], start: work.stageDates[work.stage]?.start ?? now, end: now },
});

const brDate = (iso) => iso.split("-").reverse().join("/");

function validateInput(input) {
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

function toWork(orderId, index, input, previous) {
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

export function createOrder(input, session) {
  if (!can(session.role, "order.create")) return fail("Sem permissão para criar trabalhos.");
  const data = { ...input, client: session.role === "Cliente" ? session.user : input.client };
  const error = validateInput(data);
  if (error) return fail(error);

  const current = getSnapshot();
  const highest = current.orders.reduce((max, order) => Math.max(max, Number(order.id.replace(/\D/g, "")) || 0), 0);
  const id = `ID-${String(highest + 1).padStart(3, "0")}`;
  const now = new Date().toISOString();
  const order = {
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
      name: file.name,
      size: file.size,
      category: file.category,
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
  persist(async () => {
    const created = await api("/orders", { method: "POST", body: orderPayload(data) });
    await uploadFiles(created.apiId, data.files ?? [], "Cliente");
  });
  return { ok: true, id };
}

export function updateOrder(id, input, session) {
  const result = applyToOrder(id, session, (order) => {
    if (!canEditOrder(session, order)) return fail("Sem permissão para editar este trabalho.");
    const data = { ...input, client: session.role === "Cliente" ? order.client : input.client };
    const error = validateInput(data);
    if (error) return fail(error);

    const structural = order.status === "Por aprovar";
    let subWorks;
    if (structural) {
      subWorks = data.works.map((work, index) =>
        toWork(order.id, index, work, order.subWorks.find((existing) => existing.id === work.id)),
      );
      // evita ids repetidos quando se removem trabalhos do meio
      const seen = new Set();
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
  if (result.ok) persist(() => api(`/orders/${orderApiId(id)}`, { method: "PATCH", body: orderPayload(input) }));
  return result;
}

export function acceptOrder(id, deadline, session) {
  if (!can(session.role, "order.accept")) return fail("Só o administrador pode aceitar trabalhos.");
  const result = applyToOrder(id, session, (order, now) => {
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
  if (result.ok) persist(() => api(`/orders/${orderApiId(id)}/accept`, { method: "POST", body: { deadline } }));
  return result;
}

// ---------------------------------------------------------------- produção

export function assumeStage(orderId, workId, stage, session) {
  if (!can(session.role, "stage.work")) return fail("Sem permissão para assumir trabalhos.");
  const result = applyToOrder(orderId, session, (order, now) => {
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
  if (result.ok) persist(() => api(`/works/${workApiId(orderId, workId)}/assume`, { method: "POST", body: { stage } }));
  return result;
}

export function completeStage(
  orderId,
  workId,
  outcome,
  session,
  note,
) {
  if (!can(session.role, "stage.work")) return fail("Sem permissão para executar etapas.");
  const result = applyToOrder(orderId, session, (order, now) => {
    const work = order.subWorks.find((item) => item.id === workId);
    if (!work) return fail("Trabalho não encontrado.");
    if (work.status !== "Em produção") return fail("Só é possível concluir etapas de trabalhos em produção.");
    if (work.assignee !== session.user && session.role !== "Administrador") return fail("Só o responsável pode concluir esta etapa.");

    const events = [];
    let updated;
    let activity;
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
    const notes = note?.trim()
      ? [{ id: newId("N"), author: session.user, at: now, text: note.trim(), visibility: "Interno", subWorkId: workId }]
      : [];
    return {
      order: { ...mapWork(order, workId, () => updated), notes: [...order.notes, ...notes] },
      history: events,
      activity,
    };
  });
  if (result.ok) {
    const kind = outcome.kind === "hold" || outcome.kind === "finish" ? outcome.kind : "next";
    persist(() =>
      api(`/works/${workApiId(orderId, workId)}/complete`, {
        method: "POST",
        body: { kind, stage: outcome.stage, assignee: outcome.assignee, justification: outcome.justification, note },
      }),
    );
  }
  return result;
}

export function resumeWork(orderId, workId, session) {
  if (!can(session.role, "stage.work")) return fail("Sem permissão para retomar trabalhos.");
  const result = applyToOrder(orderId, session, (order) => {
    const work = order.subWorks.find((item) => item.id === workId);
    if (!work || work.status !== "Em espera") return fail("Este trabalho não está em espera.");
    if (work.assignee !== session.user && session.role !== "Administrador") return fail("Só o responsável pode retomar este trabalho.");
    return {
      order: mapWork(order, workId, (item) => ({ ...item, status: "Em produção" })),
      history: [historyEvent(session.user, `Retomou ${work.type} na etapa ${work.stage}`)],
      activity: `retomou ${work.type} em`,
    };
  });
  if (result.ok) persist(() => api(`/works/${workApiId(orderId, workId)}/resume`, { method: "POST", body: {} }));
  return result;
}

export function setPlannedDate(orderId, workId, stage, date, session) {
  if (!can(session.role, "stage.work")) return fail("Sem permissão para planear etapas.");
  const result = applyToOrder(orderId, session, (order) => ({
    order: mapWork(order, workId, (item) => ({
      ...item,
      stageDates: { ...item.stageDates, [stage]: { ...item.stageDates[stage], planned: date || undefined } },
    })),
  }));
  if (result.ok) persist(() => api(`/works/${workApiId(orderId, workId)}/planned`, { method: "POST", body: { stage, date } }));
  return result;
}

// ---------------------------------------------------------------- notas e ficheiros

export function addNote(
  orderId,
  input,
  session,
) {
  if (!can(session.role, "note.write")) return fail("Sem permissão para criar notas.");
  if (!input.text.trim()) return fail("Escreva o texto da nota.");
  const result = applyToOrder(orderId, session, (order, now) => ({
    order: {
      ...order,
      notes: [...order.notes, { id: newId("N"), author: session.user, at: now, text: input.text.trim(), visibility: input.visibility, subWorkId: input.subWorkId }],
    },
    history: [historyEvent(session.user, input.visibility === "Cliente" ? "Adicionou uma nota partilhada com o cliente" : "Adicionou uma nota interna")],
  }));
  if (result.ok) {
    persist(() =>
      api(`/orders/${orderApiId(orderId)}/notes`, {
        method: "POST",
        body: { text: input.text, visibility: input.visibility, workApiId: input.subWorkId ? workApiId(orderId, input.subWorkId) : undefined },
      }),
    );
  }
  return result;
}

export function editNote(
  orderId,
  noteId,
  input,
  session,
) {
  if (!input.text.trim()) return fail("Escreva o texto da nota.");
  const apiId = getSnapshot().orders.find((item) => item.id === orderId)?.notes.find((item) => item.id === noteId)?.apiId;
  const result = applyToOrder(orderId, session, (order, now) => {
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
  if (result.ok && apiId) persist(() => api(`/notes/${apiId}`, { method: "PATCH", body: { text: input.text, visibility: input.visibility } }));
  return result;
}

export function deleteNote(orderId, noteId, session) {
  const apiId = getSnapshot().orders.find((item) => item.id === orderId)?.notes.find((item) => item.id === noteId)?.apiId;
  const result = applyToOrder(orderId, session, (order) => {
    const note = order.notes.find((item) => item.id === noteId);
    if (!note) return fail("Nota não encontrada.");
    if (!canEditNote(session, note.author)) return fail("Só pode eliminar as suas próprias notas.");
    return {
      order: { ...order, notes: order.notes.filter((item) => item.id !== noteId) },
      history: [historyEvent(session.user, "Eliminou uma nota")],
    };
  });
  if (result.ok && apiId) persist(() => api(`/notes/${apiId}`, { method: "DELETE", body: {} }));
  return result;
}

export function addFiles(
  orderId,
  files,
  meta,
  session,
) {
  if (!can(session.role, "file.upload")) return fail("Sem permissão para carregar ficheiros.");
  if (files.length === 0) return fail("Selecione pelo menos um ficheiro.");
  const result = applyToOrder(orderId, session, (order, now) => {
    const added = files.map((file) => ({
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
  if (result.ok) persist(() => uploadFiles(orderApiId(orderId), files, meta.visibility, meta.category));
  return result;
}

/** NIF português: 9 dígitos e dígito de controlo (módulo 11). */
export function isValidNif(nif) {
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

function validateClient(input, others) {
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

function cleanClient(id, input) {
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

export function createClient(input, session) {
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
  persist(() => api("/clients", { method: "POST", body: input }));
  return { ok: true, id: client.id };
}

export function updateClient(id, input, session) {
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
  persist(() => api(`/clients/${state?.clients.find((item) => item.id === id)?.apiId ?? digits(id)}`, { method: "PATCH", body: input }));
  return { ok: true };
}
