import { useEffect, useState } from "react";
import Dashboard from "../views/Dashboard";
import Orders from "../views/Trabalhos";
import OrderDetail from "../views/DetalheTrabalho";
import CreateOrder from "../views/NovoTrabalho";
import Clients from "../views/Clientes";
import Roles from "../views/Funcoes";
import Catalogues from "../views/Catalogos";
import { logo } from "./componentes";
import { acceptanceChanges, type Role, type View, type Order, initialOrders } from "./dados";

// Endereço de cada página no Django
export const paths: Partial<Record<View, string>> = {
  dashboard: "/backoffice/dashboard/",
  orders: "/backoffice/trabalhos/",
  clients: "/backoffice/clientes/",
  roles: "/backoffice/funcoes/",
  catalogues: "/backoffice/catalogos/",
};

export default function BackOffice({ initialView }: { initialView: View }) {
  const [role, setRole] = useState<Role>("Administrador");
  const [view, setView] = useState<View>(initialView);
  const [orders, setOrders] = useState(initialOrders);
  const [selectedId, setSelectedId] = useState("ID-001");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Todos os estados");
  const [toast, setToast] = useState("");

  // Mantém o endereço certo sem recarregar a página (para não perder o que se alterou)
  useEffect(() => {
    const path = paths[view];
    if (path) window.history.replaceState(window.history.state, "", path);
  }, [view]);

  const selectedOrder = orders.find((order) => order.id === selectedId) ?? orders[0];
  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  };
  const goToOrder = (id: string) => {
    setSelectedId(id);
    setView("detail");
  };
  const acceptOrder = (id: string) => {
    const target = orders.find((item) => item.id === id);
    if (!target) return;
    setOrders((items) => items.map((item) => (item.id === id ? { ...item, ...acceptanceChanges(item) } : item)));
    showToast(`Trabalho ${id} aceite.`);
  };
  const openList = (status = "Todos os estados") => {
    setSearch("");
    setStatusFilter(status);
    setView("orders");
  };
  const updateSelected = (changes: Partial<Order>) => {
    setOrders((items) => items.map((item) => (item.id === selectedId ? { ...item, ...changes } : item)));
  };

  const navigation =
    role === "Administrador"
      ? [
          ["dashboard", "Visão geral"],
          ["orders", "Trabalhos"],
          ["clients", "Clientes"],
          ["roles", "Funções"],
          ["catalogues", "Catálogos"],
        ]
      : [
          ["dashboard", "Visão geral"],
          ["orders", role === "Cliente" ? "Meus trabalhos" : "Produção"],
        ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand" onClick={() => setView("dashboard")}>
          <img className="brand__logo" src={logo} alt="Logotipo" />
        </div>
        <nav className="nav" aria-label="Navegação principal">
          <span className="nav__eyebrow">MENU</span>
          {navigation.map(([target, label]) => (
            <button
              key={target}
              className={`nav__item ${view === target || (target === "orders" && view === "detail") ? "is-active" : ""}`}
              onClick={() => setView(target as View)}
            >
              <span className="nav__dot" />
              {label}
            </button>
          ))}
        </nav>
        <div className="sidebar__footer">
          <div className="support-card">
            <span className="support-card__icon">?</span>
            <strong>Precisa de ajuda?</strong>
            <small>Consulte o guia da plataforma</small>
          </div>
          <div className="profile">
            <span className="avatar">MS</span>
            <span>
              <strong>{role === "Cliente" ? "Clínica Exemplo" : "Marta Silva"}</strong>
              <small>{role}</small>
            </span>
            <button className="profile__logout" onClick={() => window.location.assign("/backoffice/sair/")} aria-label="Terminar sessão">↗</button>
          </div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <button className="mobile-brand" onClick={() => setView("dashboard")}><img src={logo} alt="Logotipo" /></button>
          <div className="topbar__context">
            <span className="live-dot" />
            <span>Operação atualizada</span>
          </div>
          <div className="topbar__actions">
            <label className="role-switcher">
              <span>Ver como</span>
              <select
                value={role}
                onChange={(event) => {
                  setRole(event.target.value as Role);
                  setView("dashboard");
                }}
              >
                <option>Administrador</option>
                <option>Colaborador</option>
                <option>Cliente</option>
              </select>
            </label>
            <button className="notification" aria-label="Notificações">3</button>
            <span className="avatar avatar--small">MS</span>
          </div>
        </header>

        <main className="content">
          {view === "dashboard" && (
            <Dashboard role={role} orders={orders} onNavigate={setView} onOpen={goToOrder} onOpenList={openList} onAccept={acceptOrder} />
          )}
          {view === "orders" && (
            <Orders
              role={role}
              orders={orders}
              search={search}
              setSearch={setSearch}
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              onOpen={goToOrder}
              onCreate={() => setView("create")}
            />
          )}
          {view === "detail" && (
            <OrderDetail
              role={role}
              order={selectedOrder}
              onBack={() => setView("orders")}
              onUpdate={updateSelected}
              showToast={showToast}
            />
          )}
          {view === "create" && (
            <CreateOrder
              onCancel={() => setView("orders")}
              onSubmit={(order) => {
                setOrders((items) => [order, ...items]);
                setSelectedId(order.id);
                setView("detail");
                showToast("Trabalho criado com sucesso.");
              }}
            />
          )}
          {view === "clients" && <Clients showToast={showToast} />}
          {view === "roles" && <Roles showToast={showToast} />}
          {view === "catalogues" && <Catalogues showToast={showToast} />}
        </main>
      </div>

      <nav className="mobile-nav" aria-label="Navegação móvel">
        {navigation.slice(0, 4).map(([target, label]) => (
          <button
            key={target}
            className={view === target || (target === "orders" && view === "detail") ? "is-active" : ""}
            onClick={() => setView(target as View)}
          >
            <span />
            {label.split(" ")[0]}
          </button>
        ))}
      </nav>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
