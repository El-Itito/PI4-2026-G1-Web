export type OrderStatus = "Por aprovar" | "Em produção" | "Em espera" | "Concluído";
export type Nature = "Digital" | "Físico";
export type Urgency = "normal" | "soon" | "overdue";
export type Role = "Administrador" | "Colaborador" | "Cliente";
export type Visibility = "Interno" | "Cliente";

export type Session = { role: Role; user: string; userId?: number | string; email?: string };

export type Note = {
  id: string;
  apiId?: number;
  author: string;
  at: string;
  editedAt?: string;
  text: string;
  visibility: Visibility;
  subWorkId?: string;
};

export type FileRef = {
  id: string;
  apiId?: number;
  name: string;
  size: number;
  category: string;
  visibility: Visibility;
  uploadedBy: string;
  at: string;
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
  /** Identificador na API (trabalhos vindos da API). */
  apiId?: number;
  /** Sequência de etapas do tipo de trabalho, quando vem da API. */
  sequence?: string[];
  nature?: string;
  type: string;
  teeth: number[];
  material: string;
  color: string;
  status: OrderStatus;
  stage: string;
  assignee: string;
  done: string[];
  stageDates: Record<string, StageDates>;
  physicalMaterials: PhysicalMaterial[];
};

export type HistoryEvent = {
  id: string;
  at: string;
  actor: string;
  text: string;
  /** Visível para o cliente na linha temporal. */
  public?: boolean;
};

export type Order = {
  id: string;
  apiId?: number;
  client: string;
  dentist: string;
  patient: string;
  patientSex: string;
  patientAge: number;
  nature: Nature;
  status: OrderStatus;
  createdAt: string;
  appointmentAt: string;
  acceptedAt?: string;
  deadline?: string;
  finishedAt?: string;
  createdBy: string;
  subWorks: SubWork[];
  history: HistoryEvent[];
  notes: Note[];
  files: FileRef[];
};

export type ActivityItem = {
  id: string;
  at: string;
  actor: string;
  text: string;
  orderId?: string;
};

export type ClientStatus = "Ativo" | "Por verificar" | "Inativo";

export type Dentist = {
  id: string;
  name: string;
  email: string;
  phone: string;
};

export type ClientRecord = {
  id: string;
  apiId?: number;
  name: string;
  type: string;
  nif: string;
  email: string;
  phone: string;
  address: string;
  status: ClientStatus;
  dentists: Dentist[];
};

export type TrabalhosState = {
  version: number;
  clients: ClientRecord[];
  orders: Order[];
  activity: ActivityItem[];
};
