const matrix = {
  Administrador: ["order.create", "order.edit", "order.accept", "stage.work", "note.write", "file.upload", "internal.view", "production.view"],
  Colaborador: ["stage.work", "note.write", "file.upload", "internal.view", "production.view"],
  Cliente: ["order.create"],
};

export function can(role, action) {
  return matrix[role].includes(action);
}

/** O cliente só vê os trabalhos da sua entidade. */
export function canSeeOrder(session, order) {
  return session.role !== "Cliente" || order.client === session.user;
}

export function visibleOrders(session, orders) {
  return orders.filter((order) => canSeeOrder(session, order));
}

/** O cliente edita os seus pedidos enquanto ainda não foram aceites. */
export function canEditOrder(session, order) {
  if (session.role === "Administrador") return true;
  return session.role === "Cliente" && order.client === session.user && order.status === "Por aprovar";
}

export function canEditNote(session, author) {
  return session.role === "Administrador" || (session.role === "Colaborador" && author === session.user);
}

/** Gestão de clientes: só o administrador. */
export function canManageClients(role) {
  return role === "Administrador";
}
