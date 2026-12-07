import { api, ApiError } from "./api";
import { colors, laboratoryUsers, materials, workTypes } from "@/lib/trabalhos/catalog";

/**
 * Carrega as listas da API do laboratório e converte-as para o modelo que as
 * páginas usam (clientes, trabalhos, etapas, notas, ficheiros, histórico...).
 *
 * A API não aceita filtros: cada lista vem inteira e é ligada aqui.
 */

const STORE_VERSION = 3;
const UNASSIGNED = "Não atribuído";
const letter = (index) => String.fromCharCode(65 + index);
const pad = (id, prefix) => `${prefix}-${String(id).padStart(3, "0")}`;

/** Lista obrigatória: se falhar, o carregamento falha. */
const required = async (path) => {
  const data = await api(path);
  return Array.isArray(data) ? data : [];
};

/** Lista opcional: se falhar (por exemplo, sem permissão), segue vazia. */
const optional = async (path) => {
  try {
    const data = await api(path);
    return Array.isArray(data) ? data : [];
  } catch (error) {
    // Sem sessão não há nada a fazer; nos outros casos a lista fica vazia.
    if (error instanceof ApiError && error.status === 401) throw error;
    console.warn(`A lista ${path} não pôde ser carregada: ${error.message}`);
    return [];
  }
};

export async function loadRaw() {
  const [
    users,
    clients,
    workOrders,
    works,
    workTypes,
    materials,
    colors,
    teeth,
    stages,
    stageIndexes,
    stageRecords,
    workers,
    notes,
    files,
    physicalMaterials,
  ] = await Promise.all([
    required("/users"),
    required("/clients"),
    required("/work-orders"),
    required("/works"),
    optional("/work-types"),
    optional("/materials"),
    optional("/colors"),
    optional("/teeth"),
    optional("/stages"),
    optional("/stage-indexes"),
    optional("/stage-records"),
    optional("/workers"),
    optional("/notes"),
    optional("/files"),
    optional("/physical-materials"),
  ]);
  return { users, clients, workOrders, works, workTypes, materials, colors, teeth, stages, stageIndexes, stageRecords, workers, notes, files, physicalMaterials };
}

// ------------------------------------------------------------------ valores

function mapAccountStatus(value) {
  if (value === "active") return "Ativo";
  if (value === "verification") return "Por verificar";
  return "Inativo";
}

/** A API devolve o estado como texto livre: reconhece os valores mais comuns. */
export function mapWorkStatus(raw) {
  const value = String(raw ?? "").toLowerCase();
  if (/conclu|complet|done|finish|final/.test(value)) return "Concluído";
  if (/espera|hold|wait|paus|block/.test(value)) return "Em espera";
  if (/produ|progress|andamento|execu|curso|active|started|aceit|accept/.test(value)) return "Em produção";
  return "Por aprovar";
}

function mapNature(raw) {
  return /fis|phys/i.test(String(raw ?? "")) ? "Físico" : "Digital";
}

function mapSex(raw) {
  const value = String(raw ?? "").trim();
  if (/^f/i.test(value)) return "Feminino";
  if (/^m/i.test(value)) return "Masculino";
  return value || "Outro";
}

function toIso(value, fallback) {
  if (!value) return fallback;
  const text = String(value);
  // Data sem hora: usa o meio do dia para não mudar de dia com o fuso horário.
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(text) ? `${text}T12:00:00` : text);
  return Number.isNaN(date.getTime()) ? fallback : date.toISOString();
}

function aggregateStatus(works) {
  if (works.every((work) => work.status === "Concluído")) return "Concluído";
  if (works.some((work) => work.status === "Em produção")) return "Em produção";
  if (works.some((work) => work.status === "Em espera")) return "Em espera";
  return "Por aprovar";
}

// ---------------------------------------------------------------- conversão

export function buildState(raw) {
  const byId = (list, key) => new Map(list.map((item) => [item[key], item]));
  const userById = byId(raw.users, "userId");
  const clientById = byId(raw.clients, "clientId");
  const workTypeById = byId(raw.workTypes, "workTypeId");
  const materialById = byId(raw.materials, "materialId");
  const colorById = byId(raw.colors, "colorId");
  const toothById = byId(raw.teeth, "toothId");
  const stageById = byId(raw.stages, "stageId");
  const workerById = byId(raw.workers, "workerId");

  const userName = (userId) => userById.get(userId)?.name ?? `Utilizador ${userId}`;
  const workerName = (workerId) => {
    const worker = workerById.get(workerId);
    return worker ? userName(worker.userId) : UNASSIGNED;
  };
  const stageName = (stageId) => stageById.get(stageId)?.name ?? `Etapa ${stageId}`;
  const toothNumber = (toothId) => {
    const name = String(toothById.get(toothId)?.name ?? "");
    const match = name.match(/\d{2}/);
    return match ? Number(match[0]) : toothId;
  };

  // Sequência de etapas de cada tipo de trabalho.
  const sequenceByType = new Map();
  [...raw.stageIndexes]
    .sort((a, b) => a.stageIndexId - b.stageIndexId)
    .forEach((index) => {
      const list = sequenceByType.get(index.workTypeId) ?? [];
      list.push(stageName(index.stageId));
      sequenceByType.set(index.workTypeId, list);
    });

  // ---- clientes
  const clients = raw.clients
    .map((client) => {
      const user = userById.get(client.userId);
      return {
        id: pad(client.clientId, "CLI"),
        apiId: client.clientId,
        name: user?.name ?? `Cliente ${client.clientId}`,
        type: "Cliente",
        nif: client.nif ?? "",
        email: user?.email ?? "",
        phone: user?.contactInfo ?? "",
        address: client.address ?? "",
        status: mapAccountStatus(user?.accountStatus),
        dentists: [],
      };
    })
    .sort((a, b) => a.apiId - b.apiId);

  // ---- trabalhos agrupados por encomenda
  const recordsByWork = new Map();
  for (const record of raw.stageRecords) {
    const list = recordsByWork.get(record.workId) ?? [];
    list.push(record);
    recordsByWork.set(record.workId, list);
  }
  const materialsByWork = new Map();
  for (const item of raw.physicalMaterials) {
    const list = materialsByWork.get(item.workId) ?? [];
    list.push(item);
    materialsByWork.set(item.workId, list);
  }
  const worksByOrder = new Map();
  [...raw.works]
    .sort((a, b) => a.workId - b.workId)
    .forEach((work) => {
      const list = worksByOrder.get(work.workOrderId) ?? [];
      list.push(work);
      worksByOrder.set(work.workOrderId, list);
    });

  const activity = [];

  const orders = [];
  for (const order of [...raw.workOrders].sort((a, b) => a.workOrderId - b.workOrderId)) {
    const orderWorks = worksByOrder.get(order.workOrderId) ?? [];
    // Encomendas ainda sem trabalhos não têm o que mostrar.
    if (orderWorks.length === 0) continue;

    const orderId = pad(order.workOrderId, "ID");
    const clientUser = userById.get(clientById.get(order.clientId)?.userId);
    const clientNameText = clientUser?.name ?? `Cliente ${order.clientId}`;
    const createdAt = toIso(order.creationDateTime, new Date().toISOString());
    const history = [
      { id: `H-${orderId}-created`, at: createdAt, actor: clientNameText, text: "Trabalho criado", public: true },
    ];
    activity.push({ id: `A-${orderId}-created`, at: createdAt, actor: clientNameText, text: "criou o trabalho", orderId });

    const subWorks = orderWorks.map((work, index) => {
      const type = workTypeById.get(work.workTypeId)?.name ?? `Tipo ${work.workTypeId}`;
      const sequence = sequenceByType.get(work.workTypeId) ?? [];
      const status = mapWorkStatus(work.status);

      const records = [...(recordsByWork.get(work.workId) ?? [])].sort(
        (a, b) => String(a.startDateTime ?? "").localeCompare(String(b.startDateTime ?? "")) || a.stageRecordId - b.stageRecordId,
      );
      const stageDates = {};
      const done = [];
      let open = null;
      for (const record of records) {
        const name = stageName(record.stageId);
        stageDates[name] = {
          ...(record.startDateTime ? { start: toIso(record.startDateTime) } : {}),
          ...(record.endDateTime ? { end: toIso(record.endDateTime) } : {}),
        };
        const actor = workerName(record.workerId);
        if (record.startDateTime) {
          const at = toIso(record.startDateTime);
          history.push({ id: `H-${orderId}-r${record.stageRecordId}-s`, at, actor, text: `Iniciou ${name} em ${type}` });
          activity.push({ id: `A-${orderId}-r${record.stageRecordId}-s`, at, actor, text: `iniciou ${name} em`, orderId });
        }
        if (record.endDateTime) {
          const at = toIso(record.endDateTime);
          if (!done.includes(name)) done.push(name);
          history.push({ id: `H-${orderId}-r${record.stageRecordId}-e`, at, actor, text: `Concluiu ${name} em ${type}` });
          activity.push({ id: `A-${orderId}-r${record.stageRecordId}-e`, at, actor, text: `concluiu ${name} em`, orderId });
        } else {
          open = record;
        }
      }

      const finished = status === "Concluído";
      const stage = finished
        ? "Finalizado"
        : open
          ? stageName(open.stageId)
          : (sequence.find((name) => !done.includes(name)) ?? sequence[0] ?? "Avaliação inicial");

      return {
        id: `${orderId}-${letter(index)}`,
        apiId: work.workId,
        type,
        sequence,
        teeth: (work.toothIds ?? []).map(toothNumber).sort((a, b) => a - b),
        material: materialById.get(work.materialId)?.name ?? "—",
        color: colorById.get(work.colorId)?.name ?? "—",
        status,
        stage,
        assignee: open && open.workerId ? workerName(open.workerId) : UNASSIGNED,
        done,
        stageDates,
        physicalMaterials: (materialsByWork.get(work.workId) ?? []).map((item) => ({
          id: `MAT-${item.physicalMaterialId}`,
          description: item.description ?? "",
          shippingDate: item.shippingDate ?? "",
          additionalInformation: item.additionalInformation ?? "",
        })),
        nature: work.nature,
      };
    });

    const workIds = new Map(orderWorks.map((work, index) => [work.workId, subWorks[index].id]));
    const notes = raw.notes
      .filter((note) => workIds.has(note.workId))
      .map((note) => ({
        id: `N-${note.noteId}`,
        apiId: note.noteId,
        author: userName(note.userId),
        at: toIso(note.creationDateTime, createdAt),
        text: note.content ?? "",
        visibility: note.isPublic ? "Cliente" : "Interno",
        subWorkId: workIds.get(note.workId),
      }));
    const files = raw.files
      .filter((file) => workIds.has(file.workId))
      .map((file) => ({
        id: `F-${file.fileId}`,
        apiId: file.fileId,
        name: file.filename ?? `ficheiro-${file.fileId}`,
        // O tamanho aproximado do conteúdo (base64 → bytes).
        size: Math.round(((file.base64 ?? "").length * 3) / 4),
        category: file.fileType ?? "Ficheiro",
        visibility: file.isPublic ? "Cliente" : "Interno",
        uploadedBy: userName(file.userId),
        at: toIso(file.uploadDateTime, createdAt),
      }));
    for (const note of notes) {
      activity.push({ id: `A-${note.id}`, at: note.at, actor: note.author, text: "adicionou uma nota em", orderId });
    }

    history.sort((a, b) => a.at.localeCompare(b.at));

    orders.push({
      id: orderId,
      apiId: order.workOrderId,
      client: clientNameText,
      dentist: "Não indicado",
      patient: order.patientExternalId || order.patientId || "—",
      patientSex: mapSex(order.sex),
      patientAge: Number(order.age) || 0,
      nature: mapNature(orderWorks[0].nature),
      status: aggregateStatus(subWorks),
      createdAt,
      createdBy: clientNameText,
      appointmentAt: toIso(order.nextAppointmentDate, createdAt),
      subWorks,
      history,
      notes,
      files,
    });
  }

  activity.sort((a, b) => b.at.localeCompare(a.at));

  return {
    version: STORE_VERSION,
    clients,
    orders,
    activity: activity.slice(0, 30),
  };
}

/** Carrega tudo da API e devolve o estado pronto para as páginas. */
export async function loadTrabalhos() {
  // O Django já devolve o estado pronto, filtrado pelo perfil de quem está autenticado.
  // (loadRaw/buildState ficam para a API antiga em Express.)
  const state = await api("/state");
  // Os formulários usam estas listas: passam a ser as do servidor.
  const lists = { workTypes, materials, colors, laboratoryUsers };
  for (const [key, list] of Object.entries(lists)) {
    if (state.catalogs?.[key]?.length) list.splice(0, list.length, ...state.catalogs[key]);
  }
  return state;
}
