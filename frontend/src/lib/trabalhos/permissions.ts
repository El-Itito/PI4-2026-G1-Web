import type { Order, Role, Session } from "./types";

export type Action =
  | "order.create"
  | "order.edit"
  | "order.accept"
  | "stage.work"
  | "note.write"
  | "file.upload"
  | "internal.view"
  | "production.view";

const matrix: Record<Role, Action[]> = {
  Administrador: ["order.create", "order.edit", "order.accept", "stage.work", "note.write", "file.upload", "internal.view", "production.view"],
  Colaborador: ["stage.work", "note.write", "file.upload", "internal.view", "production.view"],
  Cliente: ["order.create"],
};

export function can(role: Role, action: Action): boolean {
  return matrix[role].includes(action);
}

/** O cliente só vê os trabalhos da sua entidade. */
export function canSeeOrder(session: Session, order: Order): boolean {
  return session.role !== "Cliente" || order.client === session.user;
}

export function visibleOrders(session: Session, orders: Order[]): Order[] {
  return orders.filter((order) => canSeeOrder(session, order));
}

/** O cliente edita os seus pedidos enquanto ainda não foram aceites. */
export function canEditOrder(session: Session, order: Order): boolean {
  if (session.role === "Administrador") return true;
  return session.role === "Cliente" && order.client === session.user && order.status === "Por aprovar";
}

export function canEditNote(session: Session, author: string): boolean {
  return session.role === "Administrador" || (session.role === "Colaborador" && author === session.user);
}

/** Gestão de clientes: só o administrador. */
export function canManageClients(role: Role): boolean {
  return role === "Administrador";
}
