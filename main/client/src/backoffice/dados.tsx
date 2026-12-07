export type Role = "Administrador" | "Colaborador" | "Cliente";

export type View = "dashboard" | "orders" | "clients" | "catalogues" | "roles" | "create" | "detail";

export type OrderStatus = "Por aprovar" | "Em produção" | "Em espera" | "Concluído";

export type Permission = { create: boolean; view: boolean; modify: boolean };

export type LegacyPermission = Partial<Permission> & { read?: boolean; write?: boolean };

export type RoleDefinition = {
  name: string;
  description: string;
  users: number;
  permissions: Record<string, Permission>;
  protected?: boolean;
};

export type CatalogueRecord = {
  name: string;
  description: string;
  stages?: string[];
};

export type ClientRecord = {
  id: string;
  name: string;
  type: string;
  nif: string;
  email: string;
  phone: string;
  address: string;
  status: string;
  jobs: number;
};

export type PhysicalMaterial = {
  id: string;
  description: string;
  shippingDate: string;
  additionalInformation: string;
};

export type StageDates = { start?: string; end?: string; planned?: string };

export type SubWork = {
  id: string;
  type: string;
  teeth: number[];
  material: string;
  color: string;
  status: OrderStatus;
  stage: string;
  assignee: string;
  done?: string[];
  stageDates?: Record<string, StageDates>;
  physicalMaterials?: PhysicalMaterial[];
};

export type WorkDraft = Pick<SubWork, "id" | "type" | "teeth" | "material" | "color"> & {
  physicalMaterials: PhysicalMaterial[];
};

export type Order = {
  id: string;
  client: string;
  dentist: string;
  patient: string;
  type: string;
  nature: "Digital" | "Físico";
  status: OrderStatus;
  stage: string;
  assignee: string;
  created: string;
  appointment: string;
  urgency: "normal" | "soon" | "overdue";
  done?: string[];
  subWorks?: SubWork[];
};

export const initialOrders: Order[] = [
  {
    id: "ID-001",
    client: "Clínica Exemplo",
    dentist: "Dr. João Martins",
    patient: "Maria Antónia",
    type: "Goteira",
    nature: "Digital",
    status: "Em produção",
    stage: "Acabamento",
    assignee: "Rui Costa",
    created: "02/08/2026",
    appointment: "10/08/2026 · 15:00",
    urgency: "soon",
    subWorks: [
      { id: "ID-001-A", type: "Goteira", teeth: [14, 15, 16], material: "PMMA", color: "Transparente", status: "Em produção", stage: "Acabamento", assignee: "Rui Costa" },
      { id: "ID-001-B", type: "Coroa", teeth: [26], material: "Zircónia multicamada", color: "VITA A2", status: "Em produção", stage: "CAD CAM", assignee: "Marta Silva" },
    ],
  },
  {
    id: "ID-002",
    client: "Clínica Santa Luzia",
    dentist: "Dra. Sofia Neves",
    patient: "Paciente #1842",
    type: "Coroa · Provisório",
    nature: "Digital",
    status: "Por aprovar",
    stage: "Avaliação inicial",
    assignee: "Não atribuído",
    created: "05/08/2026",
    appointment: "12/08/2026 · 11:00",
    urgency: "normal",
  },
  {
    id: "ID-003",
    client: "Consultório Dr. Vale",
    dentist: "Dr. Miguel Vale",
    patient: "Paciente #1831",
    type: "Prótese acrílica",
    nature: "Físico",
    status: "Em espera",
    stage: "Montagem",
    assignee: "Marta Silva",
    created: "28/07/2026",
    appointment: "08/08/2026 · 09:30",
    urgency: "overdue",
    subWorks: [{
      id: "ID-003-A",
      type: "Prótese acrílica",
      teeth: [14, 15, 16],
      material: "Resina acrílica",
      color: "VITA A2",
      status: "Em espera",
      stage: "Montagem",
      assignee: "Marta Silva",
      physicalMaterials: [
        { id: "MAT-001", description: "Moldes superior e inferior em silicone", shippingDate: "2026-07-28", additionalInformation: "Enviar os moldes na caixa azul da clínica." },
        { id: "MAT-002", description: "Registo de mordida", shippingDate: "2026-07-28", additionalInformation: "Material acondicionado em saco identificado." },
      ],
    }],
  },
  {
    id: "ID-004",
    client: "Clínica Exemplo",
    dentist: "Dra. Carla Reis",
    patient: "Paciente #1829",
    type: "Facetas (x4)",
    nature: "Digital",
    status: "Concluído",
    stage: "Finalizado",
    assignee: "Marta Silva",
    created: "24/07/2026",
    appointment: "06/08/2026 · 16:00",
    urgency: "normal",
  },
];

export const initialStageRecords: CatalogueRecord[] = [
  { name: "Avaliação inicial", description: "Validação da prescrição, ficheiros e materiais recebidos." },
  { name: "Gesso", description: "Preparação e acabamento do modelo de gesso." },
  { name: "Digitalização", description: "Digitalização do modelo ou impressão recebida." },
  { name: "Impressão 3D", description: "Preparação e produção aditiva do modelo ou peça." },
  { name: "CAD CAM", description: "Desenho digital e preparação para fabrico." },
  { name: "Fresagem", description: "Produção da peça através de fresagem digital." },
  { name: "Montagem", description: "Montagem e ajuste dos componentes protéticos." },
  { name: "Acabamento", description: "Acabamento técnico e estético da peça." },
  { name: "Controlo de qualidade", description: "Verificação final de adaptação, acabamento e prescrição." },
  { name: "Embalamento e envio", description: "Preparação, acondicionamento e expedição do trabalho." },
];

export const workTypeStages: Record<string, string[]> = {
  Coroa: ["Avaliação inicial", "Gesso", "Digitalização", "CAD CAM", "Fresagem", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
  Goteira: ["Avaliação inicial", "Digitalização", "Impressão 3D", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
  Faceta: ["Avaliação inicial", "Gesso", "Digitalização", "CAD CAM", "Fresagem", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
  "Prótese acrílica": ["Avaliação inicial", "Gesso", "Montagem", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
};

export const stageNames = initialStageRecords.map((stage) => stage.name);

export const laboratoryUsers = ["Marta Silva", "Rui Costa", "Ana Lopes", "Miguel Santos", "Joana Ferreira"];

export function stagesForOrderType(type: string) {
  const matchingType = Object.keys(workTypeStages).find((name) => type.startsWith(name) || (name === "Faceta" && type.startsWith("Facetas")));
  return matchingType ? workTypeStages[matchingType] : stageNames;
}

export function doneStages(item: Pick<Order, "type" | "stage" | "done"> | SubWork) {
  if (item.done) return item.done;
  const sequence = stagesForOrderType(item.type);
  if (item.stage === "Finalizado") return sequence;
  const index = sequence.indexOf(item.stage);
  return index > 0 ? sequence.slice(0, index) : [];
}

export function subWorksForOrder(order: Order): SubWork[] {
  return order.subWorks ?? [{
    id: `${order.id}-A`,
    type: order.type,
    teeth: [14, 15, 16],
    material: "Zircónia multicamada",
    color: "VITA A2",
    status: order.status,
    stage: order.stage,
    assignee: order.assignee,
    done: order.done,
  }];
}

export const TODAY = "2026-08-07";

export function formatDay(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("pt-PT", { day: "2-digit", month: "short" }).replace(".", "");
}

export function addDays(iso: string, days: number) {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  const value = date.toISOString().slice(0, 10);
  return value > TODAY ? TODAY : value;
}

export function createdToIso(created: string) {
  const [day, month, year] = created.split("/");
  return `${year}-${month}-${day}`;
}

export function acceptanceChanges(order: Order): Partial<Order> {
  const works = subWorksForOrder(order);
  return {
    status: "Em produção",
    stage: "Avaliação inicial",
    subWorks: works.map((work) => ({
      ...work,
      status: "Em produção" as OrderStatus,
      stage: "Avaliação inicial",
      stageDates: { ...work.stageDates, "Avaliação inicial": { ...work.stageDates?.["Avaliação inicial"], start: TODAY } },
    })),
  };
}
