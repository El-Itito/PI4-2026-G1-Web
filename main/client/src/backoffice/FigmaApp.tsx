import { useEffect, useMemo, useState } from "react";

type Role = "Administrador" | "Colaborador" | "Cliente";
type View = "dashboard" | "orders" | "clients" | "catalogues" | "roles" | "create" | "detail";
type OrderStatus = "Por aprovar" | "Em produção" | "Em espera" | "Concluído";
type Permission = { create: boolean; view: boolean; modify: boolean };
type LegacyPermission = Partial<Permission> & { read?: boolean; write?: boolean };
type RoleDefinition = {
  name: string;
  description: string;
  users: number;
  permissions: Record<string, Permission>;
  protected?: boolean;
};
type CatalogueRecord = {
  name: string;
  description: string;
  stages?: string[];
};
type ClientRecord = {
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
type PhysicalMaterial = {
  id: string;
  description: string;
  shippingDate: string;
  additionalInformation: string;
};
type StageDates = { start?: string; end?: string; planned?: string };
type SubWork = {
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
type WorkDraft = Pick<SubWork, "id" | "type" | "teeth" | "material" | "color"> & {
  physicalMaterials: PhysicalMaterial[];
};

type Order = {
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

const initialOrders: Order[] = [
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

const initialStageRecords: CatalogueRecord[] = [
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

const workTypeStages: Record<string, string[]> = {
  Coroa: ["Avaliação inicial", "Gesso", "Digitalização", "CAD CAM", "Fresagem", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
  Goteira: ["Avaliação inicial", "Digitalização", "Impressão 3D", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
  Faceta: ["Avaliação inicial", "Gesso", "Digitalização", "CAD CAM", "Fresagem", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
  "Prótese acrílica": ["Avaliação inicial", "Gesso", "Montagem", "Acabamento", "Controlo de qualidade", "Embalamento e envio"],
};

const stageNames = initialStageRecords.map((stage) => stage.name);
const laboratoryUsers = ["Marta Silva", "Rui Costa", "Ana Lopes", "Miguel Santos", "Joana Ferreira"];

function stagesForOrderType(type: string) {
  const matchingType = Object.keys(workTypeStages).find((name) => type.startsWith(name) || (name === "Faceta" && type.startsWith("Facetas")));
  return matchingType ? workTypeStages[matchingType] : stageNames;
}

function doneStages(item: Pick<Order, "type" | "stage" | "done"> | SubWork) {
  if (item.done) return item.done;
  const sequence = stagesForOrderType(item.type);
  if (item.stage === "Finalizado") return sequence;
  const index = sequence.indexOf(item.stage);
  return index > 0 ? sequence.slice(0, index) : [];
}

function subWorksForOrder(order: Order): SubWork[] {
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

const TODAY = "2026-08-07";

function formatDay(iso: string) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("pt-PT", { day: "2-digit", month: "short" }).replace(".", "");
}

function addDays(iso: string, days: number) {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);
  const value = date.toISOString().slice(0, 10);
  return value > TODAY ? TODAY : value;
}

function createdToIso(created: string) {
  const [day, month, year] = created.split("/");
  return `${year}-${month}-${day}`;
}

function acceptanceChanges(order: Order): Partial<Order> {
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

function Button({
  children,
  variant = "primary",
  onClick,
  type = "button",
  disabled = false,
  className = "",
}: {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button className={`button button--${variant} ${className}`} onClick={onClick} type={type} disabled={disabled}>
      {children}
    </button>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  error,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  error?: string;
  disabled?: boolean;
}) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input
        className={error ? "input input--error" : "input"}
        type={type}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && <span className="field__error">{error}</span>}
    </label>
  );
}

function SelectField({
  label,
  value,
  onChange,
  options,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  disabled?: boolean;
}) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <select className="input" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function SearchableSelect({
  label,
  value,
  onChange,
  options,
  suggested,
  emptyOption,
  placeholder = "Pesquisar…",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  suggested?: string;
  emptyOption?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const filtered = options.filter((option) => option.toLocaleLowerCase("pt-PT").includes(query.toLocaleLowerCase("pt-PT")));
  const selectedLabel = value || emptyOption || "Selecionar…";
  return (
    <div className="field searchable-select">
      <span className="field__label">{label}</span>
      <button type="button" className={`input searchable-select__trigger ${open ? "is-open" : ""}`} onClick={() => { setOpen((current) => !current); setQuery(""); }} aria-haspopup="listbox" aria-expanded={open}>
        <span>{selectedLabel}</span><i>⌄</i>
      </button>
      {open && (
        <>
          <button type="button" className="searchable-select__scrim" onClick={() => setOpen(false)} aria-label="Fechar opções" />
          <div className="searchable-select__popover">
            <div className="searchable-select__search"><span>⌕</span><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} /></div>
            <div className="searchable-select__options" role="listbox">
              {emptyOption && !query && <button type="button" className={!value ? "is-selected" : ""} onClick={() => { onChange(""); setOpen(false); }}>{emptyOption}</button>}
              {filtered.map((option) => (
                <button type="button" className={value === option ? "is-selected" : ""} key={option} onClick={() => { onChange(option); setOpen(false); }}>
                  <span>{option}</span>{option === suggested && <small>Sugerida</small>}
                </button>
              ))}
              {filtered.length === 0 && <p>Nenhum resultado encontrado.</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function StatusBadge({ status, simple = false }: { status: OrderStatus; simple?: boolean }) {
  if (simple) {
    const finishedStatus = status === "Concluído";
    return <span className={`status status--${finishedStatus ? "concluído" : "em-produção"}`}>{finishedStatus ? "Concluído" : "Em curso"}</span>;
  }
  return <span className={`status status--${status.toLowerCase().split(" ").join("-")}`}>{status}</span>;
}

// Endereço de cada página no Django
const paths: Partial<Record<View, string>> = {
  dashboard: "/backoffice/dashboard/",
  orders: "/backoffice/trabalhos/",
  clients: "/backoffice/clientes/",
  roles: "/backoffice/funcoes/",
  catalogues: "/backoffice/catalogos/",
};

const logo = `${import.meta.env.BASE_URL}logo.svg`;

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

function PublicBrand({ light = false }: { light?: boolean }) {
  return (
    <button className={`public-brand ${light ? "public-brand--light" : ""}`} onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
      <img className="public-brand__logo" src={logo} alt="Logotipo" />
    </button>
  );
}

export function LoginPage({ onBack, onLogin }: { onBack: () => void; onLogin: (email: string, password: string) => Promise<string> }) {
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"login" | "recover" | "email-sent" | "reset" | "reset-success">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const returnToLogin = () => {
    setMode("login");
    setSubmitted(false);
    setPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };
  const handleBack = () => {
    if (mode === "login") onBack();
    else returnToLogin();
  };
  return (
    <div className="login-page">
      <section className="login-visual">
        <PublicBrand light />
        <div className="login-visual__content">
          <span className="public-kicker"><i /> {mode === "login" ? "ÁREA RESERVADA" : "ACESSO SEGURO"}</span>
          <h1>{mode === "login" ? "Produção, comunicação e consultas num só lugar." : "Recupere o acesso à sua conta com segurança."}</h1>
          <p>{mode === "login" ? "Acesso exclusivo para clientes e equipa do laboratório." : "Um processo simples para proteger os dados do laboratório e dos seus clientes."}</p>
        </div>
        <small>Atelier Laboratório Digital · Lisboa</small>
      </section>
      <section className="login-panel">
        <button className="login-back" onClick={handleBack}>← {mode === "login" ? "Voltar ao website" : "Voltar ao login"}</button>
        {mode === "login" && (
          <form onSubmit={async (event) => {
            event.preventDefault();
            setSubmitted(true);
            setLoginError("");
            if (!email.trim() || !password.trim()) return;
            setLoading(true);
            setLoginError(await onLogin(email, password));
            setLoading(false);
          }}>
            <span className="eyebrow">BEM-VINDO</span><h2>Entrar na plataforma</h2><p>Utilize as credenciais fornecidas pelo laboratório.</p>
            <Field label="Email" type="email" value={email} onChange={setEmail} placeholder="nome@clinica.pt" error={submitted && !email.trim() ? "Indique o seu email." : undefined} />
            <Field label="Palavra-passe" type="password" value={password} onChange={setPassword} placeholder="A sua palavra-passe" error={submitted && !password.trim() ? "Indique a sua palavra-passe." : undefined} />
            <div className="login-options"><label><input type="checkbox" /><span>Manter sessão iniciada</span></label><button type="button" onClick={() => { setMode("recover"); setSubmitted(false); }}>Recuperar palavra-passe</button></div>
            {loginError && <p className="field__error" role="alert">{loginError}</p>}
            <Button type="submit">{loading ? "A entrar…" : "Entrar"}</Button>
            <div className="login-help"><strong>Problemas com o acesso?</strong><p>Contacte o laboratório através de <button type="button" onClick={onBack}>laboratorio@atelier.pt</button>.</p></div>
          </form>
        )}
        {mode === "recover" && (
          <form onSubmit={(event) => { event.preventDefault(); setSubmitted(true); if (email.trim()) { setMode("email-sent"); setSubmitted(false); } }}>
            <span className="eyebrow">RECUPERAR ACESSO</span><h2>Recuperar palavra-passe</h2><p>Indique o email associado à sua conta. Enviaremos as instruções para definir uma nova palavra-passe.</p>
            <Field label="Email da conta" type="email" value={email} onChange={setEmail} placeholder="nome@clinica.pt" error={submitted && !email.trim() ? "Indique o email associado à conta." : undefined} />
            <Button type="submit">Enviar instruções</Button>
            <button type="button" className="login-secondary-link" onClick={returnToLogin}>Já se lembra? Voltar ao login</button>
          </form>
        )}
        {mode === "email-sent" && (
          <div className="login-status">
            <span className="login-status__icon">✓</span>
            <span className="eyebrow">EMAIL ENVIADO</span><h2>Consulte a sua caixa de entrada</h2>
            <p>Se existir uma conta associada a <strong>{email}</strong>, receberá uma ligação válida durante 30 minutos.</p>
            <div className="login-status__notice"><strong>Protótipo de demonstração</strong><span>Utilize o botão abaixo para simular a abertura da ligação recebida por email.</span></div>
            <Button onClick={() => setMode("reset")}>Definir nova palavra-passe</Button>
            <button type="button" className="login-secondary-link" onClick={() => setMode("recover")}>Reenviar para outro email</button>
          </div>
        )}
        {mode === "reset" && (
          <form onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            if (newPassword.length >= 8 && /\d/.test(newPassword) && newPassword === confirmPassword) {
              setMode("reset-success");
              setSubmitted(false);
            }
          }}>
            <span className="eyebrow">NOVA CREDENCIAL</span><h2>Definir nova palavra-passe</h2><p>Escolha uma palavra-passe diferente da utilizada anteriormente.</p>
            <Field label="Nova palavra-passe" type="password" value={newPassword} onChange={setNewPassword} placeholder="Mínimo de 8 caracteres" error={submitted && (newPassword.length < 8 || !/\d/.test(newPassword)) ? "Use pelo menos 8 caracteres e um número." : undefined} />
            <Field label="Confirmar palavra-passe" type="password" value={confirmPassword} onChange={setConfirmPassword} placeholder="Repita a nova palavra-passe" error={submitted && newPassword !== confirmPassword ? "As palavras-passe não coincidem." : undefined} />
            <div className="password-rules">
              <span className={newPassword.length >= 8 ? "is-valid" : ""}>Pelo menos 8 caracteres</span>
              <span className={/\d/.test(newPassword) ? "is-valid" : ""}>Pelo menos um número</span>
              <span className={newPassword.length > 0 && newPassword === confirmPassword ? "is-valid" : ""}>As palavras-passe coincidem</span>
            </div>
            <Button type="submit">Alterar palavra-passe</Button>
          </form>
        )}
        {mode === "reset-success" && (
          <div className="login-status">
            <span className="login-status__icon">✓</span>
            <span className="eyebrow">ACESSO ATUALIZADO</span><h2>Palavra-passe alterada</h2>
            <p>A sua nova palavra-passe já está ativa. Pode utilizá-la para entrar na plataforma.</p>
            <Button onClick={returnToLogin}>Voltar ao login</Button>
          </div>
        )}
      </section>
    </div>
  );
}

function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

function Dashboard({
  role,
  orders,
  onNavigate,
  onOpen,
  onOpenList,
  onAccept,
}: {
  role: Role;
  orders: Order[];
  onNavigate: (view: View) => void;
  onOpen: (id: string) => void;
  onOpenList: (status?: string) => void;
  onAccept: (id: string) => void;
}) {
  const pendingOrders = orders.filter((order) => order.status === "Por aprovar");
  const collaborator = role === "Colaborador";
  const client = role === "Cliente";
  const myOrders = orders.filter((order) => order.assignee === "Marta Silva" || order.subWorks?.some((work) => work.assignee === "Marta Silva"));
  const priorityOrders = client ? orders.filter((order) => order.client === "Clínica Exemplo") : orders;
  const all = "Todos os estados";
  const metrics: [string, string, string, string][] = client
    ? [
        ["3", "Trabalhos ativos", "A acompanhar", all],
        ["1", "A aguardar aprovação", "Consulta já indicada", "Por aprovar"],
        ["1", "Pronto para entrega", "Concluído", "Concluído"],
        ["2", "Novas mensagens", "Desde ontem", all],
      ]
    : collaborator
      ? [
          ["4", "Disponíveis", "Para assumir", "Por aprovar"],
          ["3", "Atribuídos a mim", "Em produção", "Em produção"],
          ["2", "Consultas próximas", "Nas próximas 48h", all],
          ["12", "Concluídos", "Este mês", "Concluído"],
        ]
      : [
          ["18", "Trabalhos ativos", "+3 esta semana", all],
          [String(pendingOrders.length), "Por aceitar", "Requerem revisão", "Por aprovar"],
          ["11", "Em produção", "6 colaboradores", "Em produção"],
          ["3", "Consultas prioritárias", "Nas próximas 48h", all],
        ];

  return (
    <>
      <PageHeading
        eyebrow="DIA 7 · AGOSTO 2026"
        title={client ? "Bom dia, Clínica Exemplo" : "Bom dia, Marta"}
        description={
          collaborator
            ? "Acompanhe as suas tarefas e mantenha a produção em movimento."
            : client
              ? "Acompanhe o progresso dos seus pedidos ao laboratório."
              : "Aqui está o ponto de situação do laboratório hoje."
        }
        action={
          <Button onClick={() => onNavigate(client ? "create" : collaborator ? "orders" : "create")}>
            {client ? "Pedir trabalho" : collaborator ? "Ver produção" : "+ Novo trabalho"}
          </Button>
        }
      />

      <section className="metric-grid" aria-label="Indicadores">
        {metrics.map(([value, label, helper, target], index) => (
          <button type="button" className={`metric-card metric-card--link ${index === 2 ? "metric-card--accent" : ""}`} key={label} onClick={() => onOpenList(target)} aria-label={`${label}: ${value}. Abrir lista de trabalhos`}>
            <div className="metric-card__top"><span>{label}</span><i /></div>
            <strong>{value}</strong>
            <small>{helper}</small>
          </button>
        ))}
      </section>

      {!client && (
        <section className="panel panel--large accept-jobs">
          <div className="panel__heading">
            <div>
              <span className="eyebrow">POR ACEITAR</span>
              <h2>Trabalhos a aguardar aceitação</h2>
            </div>
            <Button variant="ghost" onClick={() => onOpenList("Por aprovar")}>Ver mais →</Button>
          </div>
          <div className="accept-list">
            {pendingOrders.length === 0 && <p className="empty-note">Não existem trabalhos a aguardar aceitação.</p>}
            {pendingOrders.slice(0, 3).map((order) => (
              <div className="accept-row" key={order.id}>
                <span className="priority-row__main">
                  <strong>{order.id} · {order.patient}</strong>
                  <small>{order.client} · {order.type}</small>
                </span>
                <span className="priority-row__date">
                  <small>Próxima consulta</small>
                  <strong>{order.appointment}</strong>
                </span>
                <span className="accept-row__actions">
                  <Button variant="ghost" onClick={() => onOpen(order.id)}>Ver detalhe</Button>
                  <Button onClick={() => onAccept(order.id)}>Aceitar</Button>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {role === "Administrador" && (
        <section className="panel panel--large my-jobs">
          <div className="panel__heading">
            <div>
              <span className="eyebrow">MINHA FILA</span>
              <h2>Os meus trabalhos</h2>
            </div>
            <span className="progress-label">{myOrders.length} atribuídos a mim</span>
          </div>
          <div className="priority-list">
            {myOrders.length === 0 && <p className="empty-note">Não tem trabalhos atribuídos neste momento.</p>}
            {myOrders.map((order) => (
              <button className="priority-row" key={order.id} onClick={() => onOpen(order.id)}>
                <span className={`appointment-marker appointment-marker--${order.urgency}`} />
                <span className="priority-row__main">
                  <strong>{order.id} · {order.patient}</strong>
                  <small>{order.client} · {order.type}</small>
                </span>
                <span className="priority-row__stage">{client ? (order.status === "Concluído" ? "Concluído" : "Em curso") : order.stage}</span>
                <span className="priority-row__date">
                  <small>Próxima consulta</small>
                  <strong>{order.appointment}</strong>
                </span>
                <span className="chevron">→</span>
              </button>
            ))}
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
            <Button variant="ghost" onClick={() => onOpenList()}>Ver mais →</Button>
          </div>
          <div className="priority-list">
            {priorityOrders.slice(0, 3).map((order) => (
              <button className="priority-row" key={order.id} onClick={() => onOpen(order.id)}>
                <span className={`appointment-marker appointment-marker--${order.urgency}`} />
                <span className="priority-row__main">
                  <strong>{order.id} · {order.patient}</strong>
                  <small>{order.client} · {order.type}</small>
                </span>
                <span className="priority-row__stage">{client ? (order.status === "Concluído" ? "Concluído" : "Em curso") : order.stage}</span>
                <span className="priority-row__date">
                  <small>Próxima consulta</small>
                  <strong>{order.appointment}</strong>
                </span>
                <span className="chevron">→</span>
              </button>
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
            <div className="activity"><span className="activity__avatar">RC</span><p><strong>Rui Costa</strong> iniciou Acabamento em <b>ID-001</b><small>Há 18 minutos</small></p></div>
            <div className="activity"><span className="activity__avatar">AL</span><p><strong>Ana Lopes</strong> adicionou 3 fotografias<small>Há 42 minutos</small></p></div>
            <div className="activity"><span className="activity__avatar activity__avatar--gold">CE</span><p><strong>Clínica Exemplo</strong> enviou uma mensagem<small>Há 1 hora</small></p></div>
          </div>
        </aside>
      </div>
    </>
  );
}

function Orders({
  role,
  orders,
  search,
  setSearch,
  statusFilter,
  setStatusFilter,
  onOpen,
  onCreate,
}: {
  role: Role;
  orders: Order[];
  search: string;
  setSearch: (value: string) => void;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  onOpen: (id: string) => void;
  onCreate: () => void;
}) {
  const filtered = useMemo(
    () =>
      orders.filter((order) => {
        const matchesSearch = `${order.id} ${order.client} ${order.patient} ${order.type}`.toLowerCase().includes(search.toLowerCase());
        const matchesStatus = statusFilter === "Todos os estados" || order.status === statusFilter;
        const matchesClient = role !== "Cliente" || order.client === "Clínica Exemplo";
        return matchesSearch && matchesStatus && matchesClient;
      }),
    [orders, search, statusFilter, role],
  );

  return (
    <>
      <PageHeading
        eyebrow={role === "Colaborador" ? "PRODUÇÃO" : "GESTÃO"}
        title={role === "Cliente" ? "Meus trabalhos" : "Trabalhos"}
        description={`${filtered.length} trabalhos · Ordenados pela próxima consulta`}
        action={role !== "Colaborador" ? <Button onClick={onCreate}>+ {role === "Cliente" ? "Pedir trabalho" : "Novo trabalho"}</Button> : undefined}
      />
      <section className="filter-bar">
        <label className="search-field">
          <span>⌕</span>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar por ID, cliente ou paciente…" />
        </label>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option>Todos os estados</option>
          <option>Por aprovar</option>
          <option>Em produção</option>
          <option>Em espera</option>
          <option>Concluído</option>
        </select>
        <select><option>Todos os tipos</option><option>Digital</option><option>Físico</option></select>
        <Button variant="secondary">Mais filtros</Button>
      </section>

      <section className="orders-table">
        <div className="orders-table__head">
          <span>Pedido</span><span>Cliente / Paciente</span><span>Trabalhos incluídos</span><span>Estado geral</span><span>Progresso</span><span>Próxima consulta ↓</span><span />
        </div>
        {filtered.map((order) => {
          const works = subWorksForOrder(order);
          const completed = works.filter((work) => work.status === "Concluído").length;
          const active = works.filter((work) => work.status === "Em produção").length;
          return (
            <div className="order-group" key={order.id}>
              <button className="order-row" onClick={() => onOpen(order.id)}>
                <span className="order-id"><i className={`appointment-marker appointment-marker--${order.urgency}`} /><strong>{order.id}</strong><small>{order.created}</small></span>
                <span><strong>{order.client}</strong><small>{order.patient} · {order.dentist}</small></span>
                <span><strong>{works.length} {works.length === 1 ? "trabalho" : "trabalhos"}</strong><small>{works.map((work) => work.type).join(" · ")}</small></span>
                <span><StatusBadge status={order.status} simple={role === "Cliente"} /></span>
                <span><strong>{completed} de {works.length} concluído{works.length === 1 ? "" : "s"}</strong><small>{role === "Cliente" ? (completed === works.length ? "Concluído" : "Em curso") : active ? `${active} em produção` : completed === works.length ? "Produção concluída" : "A aguardar início"}</small></span>
                <span className={order.urgency === "overdue" ? "text-danger" : ""}><strong>{order.appointment}</strong><small>{order.urgency === "overdue" ? "Necessário reagendar" : order.urgency === "soon" ? "Consulta em 3 dias" : "Tempo disponível"}</small></span>
                <span className="row-action">→</span>
              </button>
              <div className="order-subworks">
                {works.map((work, index) => (
                  <div className="order-subwork" key={work.id}>
                    <span className="order-subwork__index">{String.fromCharCode(65 + index)}</span>
                    <span><strong>{work.type}</strong><small>Dentes {work.teeth.join(", ") || "—"} · {work.material}</small></span>
                    <StatusBadge status={work.status} simple={role === "Cliente"} />
                    {role !== "Cliente" && <span><small>Etapa atual</small><strong>{work.stage}</strong></span>}
                    {role !== "Cliente" && <span><small>Responsável</small><strong>{work.assignee}</strong></span>}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && <div className="empty-state"><strong>Nenhum trabalho encontrado</strong><p>Altere a pesquisa ou os filtros aplicados.</p></div>}
      </section>
    </>
  );
}

function OrderDetail({
  role,
  order,
  onBack,
  onUpdate,
  showToast,
}: {
  role: Role;
  order: Order;
  onBack: () => void;
  onUpdate: (changes: Partial<Order>) => void;
  showToast: (message: string) => void;
}) {
  const [tab, setTab] = useState("Resumo");
  const [standbyOpen, setStandbyOpen] = useState(false);
  const [justification, setJustification] = useState("");
  const [note, setNote] = useState("");
  const [shared, setShared] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [stageNote, setStageNote] = useState("");
  const [nextChoice, setNextChoice] = useState<string | null>(null);
  const initialSubWorks = subWorksForOrder(order);
  const [selectedSubWorkId, setSelectedSubWorkId] = useState(initialSubWorks[0].id);
  const subWorks = subWorksForOrder(order);
  const activeWork = subWorks.find((work) => work.id === selectedSubWorkId) ?? subWorks[0];
  const [assigneeChoice, setAssigneeChoice] = useState(activeWork.assignee === "Não atribuído" ? "" : activeWork.assignee);
  const client = role === "Cliente";
  const done = doneStages(activeWork);
  const finished = activeWork.status === "Concluído";
  const current = finished || activeWork.status === "Por aprovar" ? "" : activeWork.stage;
  const typeSequence = stagesForOrderType(activeWork.type);
  const pending = stageNames.filter((name) => !done.includes(name) && name !== current);
  const currentTypeIndex = typeSequence.indexOf(current);
  const suggestedStage = (currentTypeIndex >= 0 ? typeSequence.slice(currentTypeIndex + 1) : typeSequence).find((name) => pending.includes(name)) ?? "";
  const nextStage = nextChoice !== null && (nextChoice === "" || pending.includes(nextChoice)) ? nextChoice : suggestedStage;
  const nextStageOptions = [...new Set([suggestedStage, ...pending].filter(Boolean))];
  const displayedStages = [...new Set([...typeSequence, ...(current && !typeSequence.includes(current) ? [current] : [])])];
  const updateActiveWork = (changes: Partial<SubWork>) => {
    const updatedSubWorks = subWorks.map((work) => work.id === activeWork.id ? { ...work, ...changes } : work);
    const aggregateStatus: OrderStatus = updatedSubWorks.every((work) => work.status === "Concluído")
      ? "Concluído"
      : updatedSubWorks.some((work) => work.status === "Em produção")
        ? "Em produção"
        : updatedSubWorks.some((work) => work.status === "Em espera")
          ? "Em espera"
          : "Por aprovar";
    const currentWork = updatedSubWorks.find((work) => work.status !== "Concluído") ?? updatedSubWorks[0];
    onUpdate({
      subWorks: updatedSubWorks,
      type: updatedSubWorks.map((work) => work.type).join(" · "),
      status: aggregateStatus,
      stage: currentWork.stage,
      assignee: currentWork.assignee,
    });
  };

  const datesFor = (name: string): StageDates => activeWork.stageDates?.[name] ?? {};
  const withDates = (name: string, changes: StageDates) => ({ ...activeWork.stageDates, [name]: { ...datesFor(name), ...changes } });
  const completeStage = () => {
    const finishedList = [...done, current];
    const closedDates = withDates(current, { start: datesFor(current).start ?? TODAY, end: TODAY });
    if (nextStage) {
      updateActiveWork({ done: finishedList, stage: nextStage, status: "Em produção", assignee: assigneeChoice || activeWork.assignee, stageDates: { ...closedDates, [nextStage]: { ...closedDates[nextStage], start: TODAY } } });
      showToast(`${current} concluída. ${nextStage} encaminhada para ${assigneeChoice || activeWork.assignee}.`);
    } else {
      updateActiveWork({ done: finishedList, stage: "Finalizado", status: "Concluído", stageDates: closedDates });
      showToast(`${activeWork.type} concluído.`);
    }
    setStageNote("");
    setNextChoice(null);
  };

  return (
    <>
      <button className="back-link" onClick={onBack}>← Voltar aos trabalhos</button>
      <section className="detail-hero">
        <div>
          <div className="detail-hero__meta"><StatusBadge status={order.status} simple={client} /><span>{order.nature}</span><span>Criado em {order.created}</span></div>
          <h1>{order.id} · {order.patient}</h1>
          <p>{order.client} · {order.dentist}</p>
        </div>
        <div className={`appointment-box appointment-box--${order.urgency}`}>
          <span>Próxima consulta</span>
          <strong>{order.appointment}</strong>
          <small>{order.urgency === "overdue" ? "Necessário reagendar" : order.urgency === "soon" ? "3 dias restantes" : "Tempo disponível"}</small>
        </div>
      </section>

      {!client && order.status === "Por aprovar" && (
        <section className="acceptance-banner">
          <div><strong>Este trabalho aguarda avaliação</strong><p>Confirme os dados e a data da próxima consulta antes de aceitar.</p></div>
          <Button
            onClick={() => {
              onUpdate(acceptanceChanges(order));
              showToast("Trabalho aceite. Tempo até à consulta em acompanhamento.");
            }}
          >
            Aceitar trabalho
          </Button>
        </section>
      )}

      <div className="tabs">
        {["Resumo", "Produção", "Notas e ficheiros", "Comunicação"].map((item) => (
          <button key={item} className={tab === item ? "is-active" : ""} onClick={() => setTab(item)}>{item}</button>
        ))}
      </div>

      <section className="subwork-switcher" aria-label="Trabalhos incluídos">
        <div className="subwork-switcher__heading"><span className="eyebrow">TRABALHOS INCLUÍDOS</span><strong>{subWorks.length}</strong></div>
        <div>
          {subWorks.map((work, index) => (
            <button
              key={work.id}
              className={activeWork.id === work.id ? "is-active" : ""}
              onClick={() => {
                setSelectedSubWorkId(work.id);
                setAssigneeChoice(work.assignee === "Não atribuído" ? "" : work.assignee);
                setNextChoice(null);
              }}
            >
              <span>{String.fromCharCode(65 + index)}</span>
              <span><strong>{work.type}</strong><small>Dentes {work.teeth.join(", ") || "—"}{client ? "" : ` · ${work.stage}`}</small></span>
              <StatusBadge status={work.status} simple={client} />
            </button>
          ))}
        </div>
      </section>

      {tab === "Resumo" && (
        <div className="detail-grid">
          <section className="panel info-card">
            <div className="section-title"><span className="eyebrow">ESPECIFICAÇÕES</span><h2>Dados do trabalho</h2></div>
            <dl className="data-grid">
              <div><dt>Tipo de trabalho</dt><dd>{activeWork.type}</dd></div>
              <div><dt>Natureza</dt><dd>{order.nature}</dd></div>
              <div><dt>Material</dt><dd>{activeWork.material}</dd></div>
              <div><dt>Cor</dt><dd>{activeWork.color}</dd></div>
              <div><dt>Próxima consulta</dt><dd>{order.appointment}</dd></div>
              <div><dt>Dentes</dt><dd>{activeWork.teeth.join(", ")}</dd></div>
            </dl>
            {order.nature === "Digital" ? (
              <div className="file-preview"><span className="file-preview__visual">STL</span><span><strong>scan_superior_maria.stl</strong><small>24,8 MB · Carregado em 02 ago</small></span><Button variant="ghost">Pré-visualizar</Button></div>
            ) : (
              <div className="physical-materials-detail">
                <div><span className="eyebrow">MATERIAIS ENVIADOS</span><strong>{activeWork.physicalMaterials?.length ?? 0}</strong></div>
                {activeWork.physicalMaterials?.length ? activeWork.physicalMaterials.map((item, index) => (
                  <article key={item.id}>
                    <span>{index + 1}</span>
                    <p><strong>{item.description}</strong><small>Enviado em {new Date(`${item.shippingDate}T12:00`).toLocaleDateString("pt-PT")}</small>{item.additionalInformation && <em>{item.additionalInformation}</em>}</p>
                  </article>
                )) : <p className="physical-materials-detail__empty">O cliente não registou materiais físicos para este trabalho.</p>}
              </div>
            )}
          </section>
          <section className="panel odontogram-card">
            <div className="section-title"><span className="eyebrow">ODONTOGRAMA</span><h2>Dentes selecionados</h2></div>
            <Odontogram selected={activeWork.teeth} onToggle={() => undefined} readonly />
          </section>
          <section className="panel timeline-card">
            <div className="section-title"><span className="eyebrow">HISTÓRICO</span><h2>Linha temporal</h2></div>
            <div className="mini-timeline">
              <p><i /><span><strong>Trabalho criado</strong><small>02 ago · 09:12 · Clínica Exemplo</small></span></p>
              <p><i /><span><strong>Aceite pelo laboratório</strong><small>02 ago · 10:04{client ? "" : " · Marta Silva"}</small></span></p>
              <p><i className="active" /><span><strong>Produção iniciada</strong><small>05 ago · 09:14</small></span></p>
            </div>
          </section>
        </div>
      )}

      {tab === "Produção" && client && (
        <section className="panel production-panel">
          <div className="panel__heading"><div><span className="eyebrow">ESTADO</span><h2>Estado do trabalho</h2></div><StatusBadge status={activeWork.status} simple /></div>
          <p>{finished ? "Este trabalho está concluído." : "Este trabalho está em curso. Será notificado quando estiver concluído."}</p>
        </section>
      )}

      {tab === "Produção" && !client && (
        <div className="production-layout">
          <section className="panel production-panel">
            <div className="panel__heading"><div><span className="eyebrow">PERCURSO</span><h2>Etapas de produção</h2></div><span className="progress-label">{done.length} de {displayedStages.length} concluídas</span></div>
            <div className="stage-list">
              {displayedStages.map((name, index) => {
                const state = done.includes(name) ? "done" : name === current ? "active" : "next";
                const queued = state === "next" && !finished && name === nextStage;
                const dates = datesFor(name);
                const createdIso = createdToIso(order.created);
                const start = dates.start ?? (state === "done" ? addDays(createdIso, index) : state === "active" ? TODAY : undefined);
                const end = dates.end ?? (state === "done" ? addDays(createdIso, index + 1) : undefined);
                const dateLabel = state === "done"
                  ? `${start ? formatDay(start) : ""}${end && end !== start ? ` → ${formatDay(end)}` : ""}`
                  : state === "active" && start ? `Desde ${formatDay(start)}` : "";
                return (
                  <div className={`stage stage--${state}${queued ? " stage--queued" : ""}`} key={name}>
                    <span className="stage__index">{state === "done" ? "✓" : index + 1}</span>
                    <span><strong>{name}</strong><small>{state === "done" ? "Concluída" : state === "active" ? `${activeWork.assignee} · Em curso` : queued ? "Seguinte a iniciar" : "Pendente"}{dateLabel && ` · ${dateLabel}`}</small></span>
                    <span className="stage__aside">
                      {state !== "done" && !finished && (client
                        ? dates.planned && <span className="stage__planned">Prevista {formatDay(dates.planned)}</span>
                        : <label className="stage__planned">Prevista<input type="date" value={dates.planned ?? ""} onChange={(event) => updateActiveWork({ stageDates: withDates(name, { planned: event.target.value || undefined }) })} /></label>)}
                      {state === "active" && <span className="status status--em-produção">Em curso</span>}
                      {state === "next" && !client && !finished && !current && activeWork.status !== "Por aprovar" && (
                        <button className="stage__action" onClick={() => updateActiveWork({ stage: name, status: "Em produção", stageDates: withDates(name, { start: TODAY }) })}>Iniciar</button>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
          {!client && (
            <aside className="panel stage-actions">
              <span className="eyebrow">ETAPA ATUAL</span><h2>{finished ? "Finalizado" : current || "Sem etapa em curso"}</h2>
              {current ? (
                <>
                  <p>Registe o progresso antes de concluir ou encaminhar esta etapa.</p>
                  <label className="field"><span className="field__label">Nota de produção</span><textarea className="input" value={stageNote} onChange={(event) => setStageNote(event.target.value)} placeholder="Adicionar observações…" /></label>
                  <SearchableSelect
                    label="Próxima etapa"
                    value={nextStage}
                    onChange={setNextChoice}
                    options={nextStageOptions}
                    suggested={suggestedStage}
                    emptyOption="Nenhuma — finalizar trabalho"
                    placeholder="Pesquisar no catálogo de etapas…"
                  />
                  <SearchableSelect
                    label="Encaminhar para"
                    value={assigneeChoice}
                    onChange={setAssigneeChoice}
                    options={laboratoryUsers}
                    placeholder="Pesquisar utilizador…"
                  />
                  <Button onClick={completeStage}>{nextStage ? "Concluir e avançar" : "Concluir e finalizar trabalho"}</Button>
                  <Button variant="ghost" onClick={() => setStandbyOpen(true)}>Colocar em espera</Button>
                </>
              ) : (
                <p>{finished ? "Todas as etapas deste trabalho foram concluídas." : activeWork.status === "Por aprovar" ? "Aceite o pedido para iniciar a produção." : "Escolha a etapa a iniciar na lista."}</p>
              )}
            </aside>
          )}
        </div>
      )}

      {tab === "Notas e ficheiros" && (
        <div className="detail-grid">
          <section className="panel notes-panel">
            <div className="panel__heading"><div><span className="eyebrow">REGISTO</span><h2>Notas</h2></div></div>
            {!client && (
              <div className="composer">
                <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Escrever uma nota sobre este trabalho…" />
                <div><label className="visibility-toggle"><input type="checkbox" checked={shared} onChange={(event) => setShared(event.target.checked)} /><span>Partilhar com o cliente</span></label><Button onClick={() => { if (note) { setNote(""); showToast(shared ? "Nota publicada para o cliente." : "Nota interna adicionada."); } }}>Adicionar nota</Button></div>
              </div>
            )}
            <div className="note"><div><span className="avatar avatar--small">RC</span><p><strong>Rui Costa</strong><small>Hoje · 10:28</small></p><span className="visibility visibility--internal">Interno</span></div><p>A adaptação está confirmada. Avançar com polimento fino na zona cervical.</p></div>
            <div className="note"><div><span className="avatar avatar--small">MS</span><p><strong>Marta Silva</strong><small>05 ago · 14:12</small></p><span className="visibility">Cliente</span></div><p>O trabalho está em produção e será acompanhado em função da próxima consulta.</p></div>
          </section>
          <section className="panel files-panel">
            <div className="panel__heading"><div><span className="eyebrow">ANEXOS</span><h2>Ficheiros</h2></div>{!client && <Button variant="secondary" onClick={() => setUploadOpen(true)}>Carregar</Button>}</div>
            {["scan_superior_maria.stl", "fotografia_frontal.jpg", "prescricao_clinica.pdf"].map((file, index) => (
              <div className="file-row" key={file}><span>{index === 0 ? "3D" : index === 1 ? "IMG" : "PDF"}</span><p><strong>{file}</strong><small>{index === 0 ? "24,8 MB" : "2,4 MB"} · {index === 1 ? "Interno" : "Partilhado"}</small></p><button>↓</button></div>
            ))}
          </section>
        </div>
      )}

      {tab === "Comunicação" && (
        <section className="panel messages">
          <div className="panel__heading"><div><span className="eyebrow">CONVERSA</span><h2>Clínica Exemplo</h2></div><span className="status status--em-produção">Associado a {order.id}</span></div>
          <div className="message-history">
            <div className="message message--received"><small>Clínica Exemplo · Ontem, 16:20</small><p>Bom dia. Conseguem confirmar se estará pronto antes da próxima consulta?</p></div>
            <div className="message message--sent"><small>Marta Silva · Hoje, 09:05</small><p>Bom dia. Sim, o tempo disponível até à consulta é suficiente.</p></div>
          </div>
          <div className="message-composer"><button>＋</button><input placeholder="Escrever mensagem…" /><Button onClick={() => showToast("Mensagem adicionada à conversa.")}>Enviar</Button></div>
        </section>
      )}

      {standbyOpen && (
        <div className="modal-backdrop">
          <section className="modal">
            <span className="eyebrow">ALTERAR ESTADO</span><h2>Colocar trabalho em espera</h2>
            <p>Indique o motivo. Esta justificação ficará no histórico de produção.</p>
            <label className="field"><span className="field__label">Justificação obrigatória</span><textarea className="input" value={justification} onChange={(event) => setJustification(event.target.value)} placeholder="Ex.: Aguardar confirmação da cor pelo cliente" /></label>
            <div className="modal__actions"><Button variant="secondary" onClick={() => setStandbyOpen(false)}>Cancelar</Button><Button disabled={!justification.trim()} onClick={() => { updateActiveWork({ status: "Em espera" }); setStandbyOpen(false); showToast(`${activeWork.type} colocado em espera.`); }}>Confirmar espera</Button></div>
          </section>
        </div>
      )}
      {uploadOpen && (
        <FileUploadModal
          onClose={() => setUploadOpen(false)}
          onUpload={(count) => {
            setUploadOpen(false);
            showToast(`${count} ${count === 1 ? "ficheiro adicionado" : "ficheiros adicionados"} ao trabalho.`);
          }}
        />
      )}
    </>
  );
}

function Odontogram({
  selected,
  onToggle,
  readonly = false,
}: {
  selected: number[];
  onToggle: (tooth: number) => void;
  readonly?: boolean;
}) {
  const upper = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
  const lower = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
  return (
    <div className="odontogram">
      <span className="arch-label">SUPERIOR</span>
      <div className="teeth-row teeth-row--upper">
        {upper.map((tooth) => <button disabled={readonly} className={selected.includes(tooth) ? "selected" : ""} key={tooth} onClick={() => onToggle(tooth)}><i /><small>{tooth}</small></button>)}
      </div>
      <div className="mouth-line" />
      <div className="teeth-row teeth-row--lower">
        {lower.map((tooth) => <button disabled={readonly} className={selected.includes(tooth) ? "selected" : ""} key={tooth} onClick={() => onToggle(tooth)}><i /><small>{tooth}</small></button>)}
      </div>
      <span className="arch-label">INFERIOR</span>
      <p className="selected-teeth"><strong>{selected.length}</strong> dentes selecionados <span>{selected.join(" · ") || "Nenhum"}</span></p>
    </div>
  );
}

function CreateOrder({ onCancel, onSubmit }: { onCancel: () => void; onSubmit: (order: Order) => void }) {
  const [nature, setNature] = useState<"Digital" | "Físico">("Digital");
  const [client, setClient] = useState("Clínica Exemplo");
  const [dentist, setDentist] = useState("");
  const [patient, setPatient] = useState("");
  const [appointment, setAppointment] = useState("2026-08-14T14:30");
  const [works, setWorks] = useState<WorkDraft[]>([
    { id: `NEW-${Date.now()}`, type: "Coroa", teeth: [14], material: "Zircónia multicamada", color: "VITA A2", physicalMaterials: [] },
  ]);
  const [activeWorkId, setActiveWorkId] = useState(works[0].id);
  const [submitted, setSubmitted] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
  const activeWork = works.find((work) => work.id === activeWorkId) ?? works[0];
  const updateWork = (changes: Partial<typeof activeWork>) => setWorks((current) => current.map((work) => work.id === activeWork.id ? { ...work, ...changes } : work));
  const toggleTooth = (tooth: number) => updateWork({ teeth: activeWork.teeth.includes(tooth) ? activeWork.teeth.filter((item) => item !== tooth) : [...activeWork.teeth, tooth] });
  const invalid = !patient.trim() || !appointment || works.length === 0 || works.some((work) => !work.type || work.teeth.length === 0 || work.physicalMaterials.some((item) => !item.description.trim() || !item.shippingDate));
  const addWork = () => {
    const id = `NEW-${Date.now()}`;
    setWorks((current) => [...current, { id, type: "Coroa", teeth: [], material: "Zircónia multicamada", color: "VITA A2", physicalMaterials: [] }]);
    setActiveWorkId(id);
  };
  const removeActiveWork = () => {
    if (works.length === 1) return;
    const remaining = works.filter((work) => work.id !== activeWork.id);
    setWorks(remaining);
    setActiveWorkId(remaining[0].id);
  };
  const addPhysicalMaterial = () => updateWork({
    physicalMaterials: [...activeWork.physicalMaterials, { id: `MAT-${Date.now()}`, description: "", shippingDate: "", additionalInformation: "" }],
  });
  const updatePhysicalMaterial = (id: string, changes: Partial<PhysicalMaterial>) => updateWork({
    physicalMaterials: activeWork.physicalMaterials.map((item) => item.id === id ? { ...item, ...changes } : item),
  });
  const removePhysicalMaterial = (id: string) => updateWork({
    physicalMaterials: activeWork.physicalMaterials.filter((item) => item.id !== id),
  });

  return (
    <>
      <button className="back-link" onClick={onCancel}>← Cancelar criação</button>
      <PageHeading eyebrow="NOVO PEDIDO" title="Criar trabalho" description="Preencha a prescrição clínica e indique quando será a próxima consulta." />
      <div className="form-progress"><span className="is-active">1 <small>Identificação</small></span><i /><span className="is-active">2 <small>Trabalho</small></span><i /><span className="is-active">3 <small>Especificações</small></span><i /><span>4 <small>Revisão</small></span></div>
      <form
        className="create-layout"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
          if (invalid) return;
          const orderId = `ID-00${initialOrders.length + 1}`;
          const subWorks: SubWork[] = works.map((work, index) => ({
            ...work,
            id: `${orderId}-${String.fromCharCode(65 + index)}`,
            status: "Por aprovar",
            stage: "Avaliação inicial",
            assignee: "Não atribuído",
          }));
          onSubmit({
            id: orderId,
            client,
            dentist,
            patient,
            type: subWorks.map((work) => work.type).join(" · "),
            nature,
            status: "Por aprovar",
            stage: "Avaliação inicial",
            assignee: "Não atribuído",
            created: "07/08/2026",
            appointment: new Date(appointment).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" }).replace(",", " ·"),
            urgency: "normal",
            subWorks,
          });
        }}
      >
        <div className="form-main">
          <section className="panel form-section">
            <div className="form-section__number">01</div><div className="form-section__body">
              <div className="section-title"><span className="eyebrow">CONTEXTO</span><h2>Cliente e paciente</h2><p>Identifique a origem do pedido e a pessoa a tratar.</p></div>
              <div className="field-grid"><SelectField label="Cliente ou clínica" value={client} onChange={setClient} options={["Clínica Exemplo", "Clínica Santa Luzia", "Consultório Dr. Vale"]} /><Field label="Dentista responsável" value={dentist} onChange={setDentist} placeholder="Nome do dentista" /><Field label="Paciente" value={patient} onChange={setPatient} placeholder="Nome ou identificador" error={submitted && !patient.trim() ? "Indique o paciente." : undefined} /><div className="field-grid field-grid--compact"><SelectField label="Sexo" value="Feminino" onChange={() => undefined} options={["Feminino", "Masculino", "Outro"]} /><Field label="Idade" value="42" onChange={() => undefined} /></div></div>
            </div>
          </section>
          <section className="panel form-section">
            <div className="form-section__number">02</div><div className="form-section__body">
              <div className="section-title section-title--action"><div><span className="eyebrow">PRESCRIÇÃO</span><h2>Trabalhos incluídos</h2><p>Cada trabalho terá produção, etapas e responsável independentes.</p></div><Button variant="secondary" onClick={addWork}>+ Adicionar trabalho</Button></div>
              <div className="work-draft-tabs">
                {works.map((work, index) => <button type="button" className={work.id === activeWork.id ? "is-active" : ""} key={work.id} onClick={() => setActiveWorkId(work.id)}><span>{String.fromCharCode(65 + index)}</span><strong>{work.type}</strong><small>{work.teeth.length ? `${work.teeth.length} dente${work.teeth.length === 1 ? "" : "s"}` : "Sem dentes"}</small></button>)}
              </div>
              <div className="work-draft-label"><span className="field__label">Tipo do trabalho {String.fromCharCode(65 + works.findIndex((work) => work.id === activeWork.id))}</span>{works.length > 1 && <button type="button" onClick={removeActiveWork}>Remover este trabalho</button>}</div>
              <div className="choice-chips">{["Coroa", "Goteira", "Faceta", "Ponte", "Prótese acrílica", "Provisório"].map((type) => <button type="button" className={activeWork.type === type ? "selected" : ""} key={type} onClick={() => updateWork({ type })}>{activeWork.type === type ? "✓ " : ""}{type}</button>)}</div>
              <span className="field__label nature-label">Natureza do trabalho</span>
              <div className="nature-cards"><button type="button" className={nature === "Digital" ? "selected" : ""} onClick={() => setNature("Digital")}><span>3D</span><strong>Digital</strong><small>Ficheiros STL e fluxo CAD/CAM</small></button><button type="button" className={nature === "Físico" ? "selected" : ""} onClick={() => setNature("Físico")}><span>BOX</span><strong>Físico</strong><small>Impressões ou modelos enviados</small></button></div>
            </div>
          </section>
          <section className="panel form-section">
            <div className="form-section__number">03</div><div className="form-section__body">
              <div className="section-title"><span className="eyebrow">ODONTOGRAMA · TRABALHO {String.fromCharCode(65 + works.findIndex((work) => work.id === activeWork.id))}</span><h2>Selecione os dentes</h2><p>Esta seleção aplica-se apenas a {activeWork.type}.</p></div>
              <Odontogram selected={activeWork.teeth} onToggle={toggleTooth} />
              {submitted && activeWork.teeth.length === 0 && <span className="field__error">Selecione pelo menos um dente para este trabalho.</span>}
            </div>
          </section>
          <section className="panel form-section">
            <div className="form-section__number">04</div><div className="form-section__body">
              <div className="section-title"><span className="eyebrow">DETALHES TÉCNICOS · TRABALHO {String.fromCharCode(65 + works.findIndex((work) => work.id === activeWork.id))}</span><h2>Materiais, cor e ficheiros</h2></div>
              <div className="field-grid"><SelectField label="Material" value={activeWork.material} onChange={(material) => updateWork({ material })} options={["Zircónia multicamada", "Dissilicato de lítio", "PMMA"]} /><SelectField label="Cor" value={activeWork.color} onChange={(color) => updateWork({ color })} options={["VITA A1", "VITA A2", "VITA A3", "Transparente"]} /><Field label="Próxima consulta *" type="datetime-local" value={appointment} onChange={setAppointment} error={submitted && !appointment ? "Indique a próxima consulta." : undefined} /></div>
              {nature === "Digital" ? (
                <>
                  <button type="button" className="upload-zone" onClick={() => setUploadOpen(true)}>
                    <span>STL</span><strong>{uploadedFiles.length ? `${uploadedFiles.length} ficheiro(s) selecionado(s)` : "Adicionar ficheiros digitais"}</strong>
                    <small>{uploadedFiles.length ? uploadedFiles.join(" · ") : "STL, fotografias e documentos · máximo 100 MB"}</small>
                  </button>
                  {uploadedFiles.length > 0 && <Button variant="ghost" onClick={() => setUploadOpen(true)}>Gerir ficheiros</Button>}
                </>
              ) : (
                <div className="physical-material-editor">
                  <div className="physical-material-editor__heading">
                    <div><span className="field__label">Materiais enviados pelo cliente</span><small>Registe separadamente cada molde, impressão, modelo ou outro material físico.</small></div>
                    <Button variant="secondary" onClick={addPhysicalMaterial}>+ Adicionar material</Button>
                  </div>
                  {activeWork.physicalMaterials.length > 0 ? (
                    <div className="physical-material-editor__list">
                      {activeWork.physicalMaterials.map((item, index) => (
                        <div className="physical-material-editor__row" key={item.id}>
                          <span>{index + 1}</span>
                          <div>
                            <div className="field-grid">
                              <Field label="Descrição *" value={item.description} onChange={(description) => updatePhysicalMaterial(item.id, { description })} placeholder="Ex.: Molde superior em silicone" error={submitted && !item.description.trim() ? "Indique o material enviado." : undefined} />
                              <Field label="Data de envio *" type="date" value={item.shippingDate} onChange={(shippingDate) => updatePhysicalMaterial(item.id, { shippingDate })} error={submitted && !item.shippingDate ? "Indique a data de envio." : undefined} />
                            </div>
                            <Field label="Informação adicional" value={item.additionalInformation} onChange={(additionalInformation) => updatePhysicalMaterial(item.id, { additionalInformation })} placeholder="Acondicionamento, transportadora ou observações…" />
                          </div>
                          <button type="button" onClick={() => removePhysicalMaterial(item.id)} aria-label={`Remover material ${index + 1}`}>×</button>
                        </div>
                      ))}
                    </div>
                  ) : <div className="physical-material-editor__empty">Nenhum material físico adicionado a este trabalho.</div>}
                </div>
              )}
              <label className="field"><span className="field__label">Notas e informação adicional</span><textarea className="input" placeholder="Indicações para o laboratório…" /></label>
            </div>
          </section>
        </div>
        <aside className="panel order-summary">
          <span className="eyebrow">RESUMO</span><h2>Novo pedido</h2>
          <dl><div><dt>Cliente</dt><dd>{client}</dd></div><div><dt>Dentista</dt><dd>{dentist.trim() || "Por indicar"}</dd></div><div><dt>Paciente</dt><dd>{patient || "Por preencher"}</dd></div><div><dt>Trabalhos incluídos</dt><dd>{works.length}</dd></div>{works.map((work, index) => <div key={work.id}><dt>Trabalho {String.fromCharCode(65 + index)}</dt><dd>{work.type} · {work.teeth.join(", ") || "Sem dentes"}<small>{work.material} · {work.color}{nature === "Físico" ? ` · ${work.physicalMaterials.length} materiais enviados` : ""}</small></dd></div>)}<div><dt>Natureza</dt><dd>{nature}</dd></div><div><dt>Próxima consulta</dt><dd>{appointment ? new Date(appointment).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" }).replace(",", " ·") : "Por indicar"}</dd></div></dl>
          {submitted && invalid && <div className="form-alert">Reveja os campos assinalados antes de submeter.</div>}
          <Button type="submit">Submeter trabalho</Button><Button variant="ghost" onClick={onCancel}>Guardar rascunho</Button>
          <small className="summary-note">Esta ação simula a submissão. Não será enviado qualquer email.</small>
        </aside>
      </form>
      {uploadOpen && (
        <FileUploadModal
          title="Adicionar ficheiros ao pedido"
          onClose={() => setUploadOpen(false)}
          onUpload={(_, files) => {
            setUploadedFiles((current) => [...current, ...files]);
            setUploadOpen(false);
          }}
        />
      )}
    </>
  );
}

function Clients({ showToast }: { showToast: (message: string) => void }) {
  const [creating, setCreating] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [clients, setClients] = useState<ClientRecord[]>([
    { id: "CLI-001", name: "Clínica Exemplo", type: "Clínica", nif: "123 456 789", email: "geral@clinicaexemplo.pt", phone: "+351 210 100 200", address: "Av. da República, 120, Lisboa", status: "Ativo", jobs: 12 },
    { id: "CLI-002", name: "Clínica Santa Luzia", type: "Clínica", nif: "245 781 963", email: "geral@santaluzia.pt", phone: "+351 220 300 400", address: "Rua de Santa Luzia, 42, Porto", status: "Por verificar", jobs: 7 },
    { id: "CLI-003", name: "Consultório Dr. Vale", type: "Consultório", nif: "198 524 761", email: "geral@consultoriovale.pt", phone: "+351 234 500 600", address: "Praça Central, 8, Aveiro", status: "Ativo", jobs: 4 },
  ]);
  const detailClient = clients.find((client) => client.id === detailId);
  const editClient = clients.find((client) => client.id === editId);
  return (
    <>
      <PageHeading eyebrow="ADMINISTRAÇÃO" title="Clientes" description={`${clients.length} clientes · ${clients.filter((client) => client.status === "Por verificar").length} por verificar`} action={<Button onClick={() => setCreating(true)}>+ Adicionar cliente</Button>} />
      <section className="filter-bar"><label className="search-field"><span>⌕</span><input placeholder="Pesquisar cliente ou NIF…" /></label><select><option>Todos os tipos</option><option>Clínica</option><option>Consultório</option></select><select><option>Todos os estados</option><option>Ativo</option><option>Por verificar</option></select></section>
      <div className="client-grid">
        {clients.map((client) => (
          <article className="panel client-card" key={client.id}>
            <div className="client-card__top"><span className="client-logo">{client.name.split(" ").slice(0, 2).map((word) => word[0]).join("")}</span><StatusBadge status={client.status === "Ativo" ? "Em produção" : "Por aprovar"} /></div>
            <h2>{client.name}</h2><p>{client.type} · NIF {client.nif}</p>
            <div className="client-stats"><span><strong>{client.jobs}</strong><small>Trabalhos</small></span></div>
            <div className="client-card__actions"><Button variant="secondary" onClick={() => setDetailId(client.id)}>Ver detalhe</Button><Button variant="ghost" onClick={() => setEditId(client.id)}>Editar</Button></div>
          </article>
        ))}
      </div>
      {detailClient && (
        <ClientDetailModal
          client={detailClient}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setDetailId(null);
            setEditId(detailClient.id);
          }}
        />
      )}
      {(creating || editClient) && (
        <ClientFormModal
          initial={editClient}
          onClose={() => { setCreating(false); setEditId(null); }}
          onSave={(client) => {
            setClients((current) => editClient
              ? current.map((item) => item.id === editClient.id ? client : item)
              : [client, ...current],
            );
            setCreating(false);
            setEditId(null);
            showToast(editClient ? "Cliente atualizado." : "Cliente criado com sucesso.");
          }}
        />
      )}
    </>
  );
}

const permissionResources = [
  ["Trabalhos", "Ordens de trabalho, consultas e estado"],
  ["Produção", "Etapas, atribuições e histórico"],
  ["Clientes", "Entidades e contactos"],
  ["Colaboradores", "Contas internas e perfis"],
  ["Notas internas", "Notas e anexos privados do laboratório"],
  ["Documentos partilhados", "Conteúdo explicitamente visível ao cliente"],
  ["Comunicação", "Mensagens associadas aos trabalhos"],
  ["Catálogos", "Tipos de trabalho, materiais e cores"],
] as const;

const normalizePermission = (permission?: LegacyPermission): Permission => {
  const view = permission?.view ?? permission?.read ?? false;
  const create = permission?.create ?? permission?.write ?? false;
  const modify = permission?.modify ?? permission?.write ?? false;
  return {
    create,
    view,
    modify,
  };
};

const normalizePermissions = (permissions: Record<string, LegacyPermission>) =>
  Object.fromEntries(
    permissionResources.map(([resource]) => [resource, normalizePermission(permissions[resource])]),
  ) as Record<string, Permission>;

const permissionsFrom = (mode: "all" | "collaborator" | "reception" | "client") =>
  Object.fromEntries(
    permissionResources.map(([resource]) => {
      const base = basePermission(mode, resource);
      return [resource, base];
    }),
  ) as Record<string, Permission>;

const basePermission = (mode: "all" | "collaborator" | "reception" | "client", resource: string) => {
  if (mode === "all") return { create: true, view: true, modify: true };
  if (mode === "collaborator") {
    const modify = ["Trabalhos", "Produção", "Notas internas"].includes(resource);
    const create = modify || ["Comunicação"].includes(resource);
    const view = create || ["Clientes", "Documentos partilhados", "Catálogos"].includes(resource);
    return { create, view, modify };
  }
  if (mode === "reception") {
    const modify = ["Trabalhos", "Clientes", "Documentos partilhados", "Comunicação"].includes(resource);
    const create = modify;
    const view = modify || ["Produção", "Catálogos"].includes(resource);
    return { create, view, modify };
  }
  const allowed = ["Trabalhos", "Documentos partilhados", "Comunicação"].includes(resource);
  return {
    create: allowed && resource !== "Documentos partilhados",
    view: allowed,
    modify: allowed && resource === "Comunicação",
  };
};

function Roles({ showToast }: { showToast: (message: string) => void }) {
  const [tab, setTab] = useState<"users" | "roles">("users");
  const [editorRole, setEditorRole] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [addingUser, setAddingUser] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [userTypeFilter, setUserTypeFilter] = useState("Todos os tipos");
  const [userRoleFilter, setUserRoleFilter] = useState("Todas as funções");
  const [roles, setRoles] = useState<RoleDefinition[]>([
    { name: "Administrador", description: "Acesso total à operação e configuração da plataforma.", users: 1, permissions: permissionsFrom("all"), protected: true },
    { name: "Colaborador de laboratório", description: "Executa etapas de produção e regista informação técnica.", users: 4, permissions: permissionsFrom("collaborator") },
    { name: "Rececionista", description: "Valida pedidos, acompanha consultas e comunica com clientes.", users: 2, permissions: permissionsFrom("reception") },
    { name: "Cliente", description: "Acede apenas aos seus trabalhos e ao conteúdo partilhado.", users: 12, permissions: permissionsFrom("client") },
  ]);
  const [users, setUsers] = useState([
    { name: "Marta Silva", email: "marta@atelier.pt", type: "Colaborador", context: "Laboratório", role: "Administrador", initials: "MS" },
    { name: "Rui Costa", email: "rui@atelier.pt", type: "Colaborador", context: "Produção CAD/CAM", role: "Colaborador de laboratório", initials: "RC" },
    { name: "Ana Lopes", email: "ana@atelier.pt", type: "Colaborador", context: "Produção", role: "Colaborador de laboratório", initials: "AL" },
    { name: "Joana Melo", email: "joana@atelier.pt", type: "Colaborador", context: "Receção", role: "Rececionista", initials: "JM" },
    { name: "Clínica Exemplo", email: "geral@clinicaexemplo.pt", type: "Cliente", context: "Clínica", role: "Cliente", initials: "CE" },
    { name: "Dr. Miguel Vale", email: "miguel@consultoriovale.pt", type: "Cliente", context: "Consultório Dr. Vale", role: "Cliente", initials: "MV" },
  ]);
  const selectedRole = roles.find((item) => item.name === editorRole);
  const filteredUsers = users.filter((user) => {
    const query = userSearch.trim().toLocaleLowerCase("pt-PT");
    const matchesSearch = !query || [user.name, user.email, user.context].some((value) => value.toLocaleLowerCase("pt-PT").includes(query));
    const matchesType = userTypeFilter === "Todos os tipos" || user.type === userTypeFilter;
    const matchesRole = userRoleFilter === "Todas as funções" || user.role === userRoleFilter;
    return matchesSearch && matchesType && matchesRole;
  });

  return (
    <>
      <PageHeading
        eyebrow="ACESSOS"
        title="Funções e permissões"
        description="Controle o acesso de colaboradores e clientes aos dados do laboratório."
        action={<div className="heading-actions"><Button variant="secondary" onClick={() => setCreating(true)}>+ Criar função</Button><Button onClick={() => setAddingUser(true)}>+ Adicionar utilizador</Button></div>}
      />
      <div className="access-summary">
        <span><strong>{roles.length}</strong><small>Funções ativas</small></span>
        <span><strong>{users.length}</strong><small>Utilizadores</small></span>
        <span><strong>2</strong><small>Com receção</small></span>
        <p><i /> Alterações de acesso ficam registadas no histórico de segurança.</p>
      </div>
      <div className="catalogue-tabs access-tabs">
        <button className={tab === "users" ? "is-active" : ""} onClick={() => setTab("users")}>Utilizadores e funções</button>
        <button className={tab === "roles" ? "is-active" : ""} onClick={() => setTab("roles")}>Funções e permissões</button>
      </div>

      {tab === "users" ? (
        <section className="panel access-panel">
          <div className="access-toolbar">
            <div><span className="eyebrow">ATRIBUIÇÃO</span><h2>Funções dos utilizadores</h2><p>Altere a função de colaboradores ou clientes. O novo acesso é aplicado após guardar.</p></div>
            <Button disabled={!dirty} onClick={() => { setDirty(false); showToast("Alterações de acesso guardadas."); }}>Guardar alterações</Button>
          </div>
          <div className="access-filters">
            <label className="search-field"><span>⌕</span><input value={userSearch} onChange={(event) => setUserSearch(event.target.value)} placeholder="Pesquisar por nome, email ou contexto…" /></label>
            <select value={userTypeFilter} onChange={(event) => setUserTypeFilter(event.target.value)}>
              <option>Todos os tipos</option>
              <option>Colaborador</option>
              <option>Cliente</option>
            </select>
            <select value={userRoleFilter} onChange={(event) => setUserRoleFilter(event.target.value)}>
              <option>Todas as funções</option>
              {roles.map((accessRole) => <option key={accessRole.name}>{accessRole.name}</option>)}
            </select>
            <span>{filteredUsers.length} resultado{filteredUsers.length === 1 ? "" : "s"}</span>
          </div>
          <div className="user-role-head"><span>Utilizador</span><span>Tipo e contexto</span><span>Função atribuída</span><span>Estado</span></div>
          <div className="user-role-list">
            {filteredUsers.map((user) => (
              <div className="user-role-row" key={user.email}>
                <span className="user-identity"><i>{user.initials}</i><span><strong>{user.name}</strong><small>{user.email}</small></span></span>
                <span><strong>{user.type}</strong><small>{user.context}</small></span>
                <select
                  value={user.role}
                  onChange={(event) => {
                    setUsers((current) => current.map((item) => item.email === user.email ? { ...item, role: event.target.value } : item));
                    setDirty(true);
                  }}
                >
                  {roles.map((accessRole) => <option key={accessRole.name}>{accessRole.name}</option>)}
                </select>
                <span className="status status--concluído">Ativo</span>
              </div>
            ))}
            {filteredUsers.length === 0 && (
              <div className="access-empty"><strong>Nenhum utilizador encontrado</strong><p>Altere a pesquisa ou os filtros selecionados.</p><Button variant="ghost" onClick={() => { setUserSearch(""); setUserTypeFilter("Todos os tipos"); setUserRoleFilter("Todas as funções"); }}>Limpar filtros</Button></div>
            )}
          </div>
        </section>
      ) : (
        <div className="role-grid">
          {roles.map((accessRole) => {
            const viewCount = Object.values(accessRole.permissions).filter((permission) => permission.view).length;
            const modifyCount = Object.values(accessRole.permissions).filter((permission) => permission.modify).length;
            return (
              <article className="panel role-card" key={accessRole.name}>
                <div className="role-card__top"><span className="role-emblem">{accessRole.name.slice(0, 2).toUpperCase()}</span><span className="status status--concluído">Ativa</span></div>
                <h2>{accessRole.name}</h2><p>{accessRole.description}</p>
                <div className="role-access"><span><strong>{viewCount}</strong><small>Consultas</small></span><span><strong>{modifyCount}</strong><small>Edições</small></span><span><strong>{accessRole.users}</strong><small>Utilizadores</small></span></div>
                <Button variant="secondary" onClick={() => setEditorRole(accessRole.name)}>{accessRole.name === "Administrador" ? "Ver permissões" : "Ver e editar permissões"}</Button>
              </article>
            );
          })}
        </div>
      )}

      {addingUser && (
        <AddCollaboratorModal
          roles={roles.filter((item) => item.name !== "Cliente")}
          existingEmails={users.map((item) => item.email.toLowerCase())}
          onClose={() => setAddingUser(false)}
          onSave={(collaborator) => {
            setUsers((current) => [...current, collaborator]);
            setRoles((current) => current.map((item) => item.name === collaborator.role ? { ...item, users: item.users + 1 } : item));
            setUserTypeFilter("Todos os tipos");
            setUserRoleFilter("Todas as funções");
            setUserSearch("");
            setTab("users");
            setAddingUser(false);
            showToast(`${collaborator.name} foi adicionado como utilizador.`);
          }}
        />
      )}

      {(creating || selectedRole) && (
        <RolePermissionModal
          roles={roles}
          initial={selectedRole}
          onClose={() => { setCreating(false); setEditorRole(null); }}
          onSave={(saved) => {
            if (selectedRole?.protected || selectedRole?.name === "Administrador") {
              setEditorRole(null);
              showToast("A função Administrador é protegida e não pode ser alterada.");
              return;
            }
            setRoles((current) => selectedRole
              ? current.map((item) => item.name === selectedRole.name ? { ...saved, users: item.users } : item)
              : [...current, { ...saved, users: 0 }],
            );
            setUsers((current) => selectedRole && selectedRole.name !== saved.name ? current.map((user) => user.role === selectedRole.name ? { ...user, role: saved.name } : user) : current);
            setCreating(false);
            setEditorRole(null);
            showToast(selectedRole ? "Permissões da função atualizadas." : "Nova função criada.");
          }}
        />
      )}
    </>
  );
}

function AddCollaboratorModal({
  roles,
  existingEmails,
  onClose,
  onSave,
}: {
  roles: RoleDefinition[];
  existingEmails: string[];
  onClose: () => void;
  onSave: (user: { name: string; email: string; type: string; context: string; role: string; initials: string }) => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
    const [role, setRole] = useState((roles.find((item) => item.name === "Colaborador de laboratório") ?? roles[0]).name);
  const [submitted, setSubmitted] = useState(false);
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const emailTaken = existingEmails.includes(email.trim().toLowerCase());
  const nameError = submitted && !name.trim() ? "Indique o nome do utilizador." : undefined;
  const emailError = !submitted ? undefined : (!emailValid ? "Indique um email válido." : emailTaken ? "Já existe um utilizador com este email." : undefined);
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form
        className="modal modal--wide"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
          if (!name.trim() || !emailValid || emailTaken) return;
          const initials = name.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase();
          onSave({ name: name.trim(), email: email.trim(), type: "Colaborador", context: "Laboratório", role, initials });
        }}
      >
        <div className="modal__header">
          <div><span className="eyebrow">NOVO ACESSO</span><h2>Adicionar utilizador</h2></div>
          <button type="button" className="modal__close" onClick={onClose}>×</button>
        </div>
        <p>O utilizador recebe um convite por email para definir a palavra-passe e aceder à área reservada com a função escolhida.</p>
        <div className="role-form-grid" style={{ marginTop: 16 }}>
          <Field label="Nome completo *" value={name} onChange={setName} placeholder="Ex.: Sofia Almeida" error={nameError} />
          <Field label="Email *" type="email" value={email} onChange={setEmail} placeholder="nome@atelier.pt" error={emailError} />
          <SelectField label="Função atribuída" value={role} onChange={setRole} options={roles.map((item) => item.name)} />
        </div>
        <div className="modal__actions">
          <Button variant="ghost" onClick={onClose}>Cancelar</Button>
          <Button type="submit">Adicionar utilizador</Button>
        </div>
      </form>
    </div>
  );
}

function RolePermissionModal({
  roles,
  initial,
  onClose,
  onSave,
}: {
  roles: RoleDefinition[];
  initial?: RoleDefinition;
  onClose: () => void;
  onSave: (role: RoleDefinition) => void;
}) {
  const defaultBase = roles.find((role) => role.name === "Colaborador de laboratório") ?? roles[0];
  const protectedRole = Boolean(initial?.protected || initial?.name === "Administrador");
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [base, setBase] = useState(initial?.name ?? defaultBase.name);
  const [permissions, setPermissions] = useState<Record<string, Permission>>(
    () => normalizePermissions(initial?.permissions ?? defaultBase.permissions),
  );
  const [submitted, setSubmitted] = useState(false);
  const togglePermission = (resource: string, kind: keyof Permission) => {
    if (protectedRole) return;
    setPermissions((current) => {
      const next = { ...current, [resource]: { ...current[resource] } };
      const value = !next[resource][kind];
      next[resource][kind] = value;
      if (["create", "modify"].includes(kind) && value) {
        next[resource].view = true;
      }
      if (kind === "view" && !value) {
        Object.assign(next[resource], { create: false, modify: false });
      }
      return next;
    });
  };
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form
        className="modal permission-modal"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
          if (!protectedRole && name.trim()) onSave({ name, description, users: initial?.users ?? 0, permissions });
        }}
      >
        <div className="modal__header">
          <div><span className="eyebrow">CONTROLO DE ACESSO</span><h2>{initial ? `Editar ${initial.name}` : "Criar função"}</h2></div>
          <button type="button" className="modal__close" onClick={onClose}>×</button>
        </div>
        <p>{protectedRole ? "A função Administrador tem acesso total permanente e não pode ser alterada." : "Defina o que esta função pode criar, consultar e editar em cada área da plataforma."}</p>
        {protectedRole && <div className="modal__notice"><strong>Função protegida</strong><span>Estas permissões são essenciais para a administração da plataforma e estão disponíveis apenas para consulta.</span></div>}
        <div className="role-form-grid">
          <Field label="Nome da função *" value={name} onChange={setName} placeholder="Ex.: Técnico de acabamento" disabled={protectedRole} error={submitted && !name.trim() ? "Indique um nome para a função." : undefined} />
          <SelectField
            label="Começar a partir de"
            value={base}
            disabled={protectedRole}
            onChange={(value) => {
              setBase(value);
              const source = roles.find((role) => role.name === value);
              if (source) setPermissions(normalizePermissions(source.permissions));
            }}
            options={roles.map((role) => role.name)}
          />
        </div>
        <label className="field"><span className="field__label">Descrição</span><textarea className="input" disabled={protectedRole} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Descreva as responsabilidades desta função…" /></label>
        <div className="permission-heading">
          <div><span className="eyebrow">PERMISSÕES DA BASE DE DADOS</span><h3>Acesso por elemento</h3></div>
          <span><b title="Adicionar novos registos">Criar</b><b title="Abrir e consultar registos">Consultar</b><b title="Alterar registos existentes">Editar</b></span>
        </div>
        <div className="permission-matrix">
          {permissionResources.map(([resource, helper]) => (
            <div className="permission-row" key={resource}>
              <span><strong>{resource}</strong><small>{helper}</small></span>
              <label className="permission-check" title="Pode adicionar novos registos"><input type="checkbox" disabled={protectedRole} checked={Boolean(permissions[resource]?.create)} onChange={() => togglePermission(resource, "create")} /><i /></label>
              <label className="permission-check" title="Pode abrir e consultar registos"><input type="checkbox" disabled={protectedRole} checked={Boolean(permissions[resource]?.view)} onChange={() => togglePermission(resource, "view")} /><i /></label>
              <label className="permission-check" title="Pode alterar registos existentes"><input type="checkbox" disabled={protectedRole || !permissions[resource]?.view} checked={Boolean(permissions[resource]?.modify)} onChange={() => togglePermission(resource, "modify")} /><i /></label>
            </div>
          ))}
        </div>
        <div className="permission-legend">
          <span><i /> <b>Criar:</b> adicionar novos registos.</span>
          <span><i /> <b>Consultar:</b> abrir e ler informação existente.</span>
          <span><i /> <b>Editar:</b> alterar registos já criados.</span>
        </div>
        <div className="modal__actions">
          {protectedRole ? <Button onClick={onClose}>Fechar</Button> : <><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit">{initial ? "Guardar permissões" : "Criar função"}</Button></>}
        </div>
      </form>
    </div>
  );
}

function Catalogues({ showToast }: { showToast: (message: string) => void }) {
  const [catalogue, setCatalogue] = useState("Tipos de trabalho");
  const [formOpen, setFormOpen] = useState(false);
  const [menuIndex, setMenuIndex] = useState<number | null>(null);
  const [editIndex, setEditIndex] = useState<number | null>(null);
  const [records, setRecords] = useState<Record<string, CatalogueRecord[]>>({
    "Tipos de trabalho": [
      { name: "Coroa", description: "Restauração unitária fixa", stages: workTypeStages.Coroa },
      { name: "Goteira", description: "Dispositivo removível", stages: workTypeStages.Goteira },
      { name: "Faceta", description: "Revestimento estético anterior", stages: workTypeStages.Faceta },
      { name: "Prótese acrílica", description: "Prótese removível total ou parcial", stages: workTypeStages["Prótese acrílica"] },
    ],
    Etapas: initialStageRecords,
    Materiais: [
      { name: "Zircónia multicamada", description: "Cerâmica de alta resistência" },
      { name: "Dissilicato de lítio", description: "Cerâmica vítrea estética" },
      { name: "PMMA", description: "Material para provisórios" },
    ],
    Cores: [
      { name: "VITA A1", description: "Escala VITA Classical" },
      { name: "VITA A2", description: "Escala VITA Classical" },
      { name: "VITA A3", description: "Escala VITA Classical" },
    ],
  });
  return (
    <>
      <PageHeading eyebrow="CONFIGURAÇÃO" title="Catálogos do laboratório" description="Gerir referências usadas na criação de trabalhos." action={<Button onClick={() => setFormOpen(true)}>+ Novo registo</Button>} />
      <div className="catalogue-tabs">{["Tipos de trabalho", "Etapas", "Materiais", "Cores"].map((item) => <button className={catalogue === item ? "is-active" : ""} key={item} onClick={() => { setCatalogue(item); setMenuIndex(null); }}>{item}</button>)}</div>
      <section className="panel catalogue-list">
        <div className="catalogue-list__head"><span>Nome</span><span>Descrição</span><span>Estado</span><span /></div>
        {records[catalogue].map((record, index) => (
          <div className="catalogue-row" key={record.name}>
            <strong>{record.name}</strong>
            <span>{catalogue === "Tipos de trabalho" && record.stages?.length ? `${record.description} · ${record.stages.length} etapas` : record.description}</span>
            <span className="status status--concluído">Ativo</span>
            <div className="row-menu">
              <button aria-label={`Ações para ${record.name}`} aria-expanded={menuIndex === index} onClick={() => setMenuIndex(menuIndex === index ? null : index)}>•••</button>
              {menuIndex === index && (
                <>
                  <div className="row-menu__scrim" onClick={() => setMenuIndex(null)} />
                  <div className="row-menu__popover"><button onClick={() => { setEditIndex(index); setMenuIndex(null); }}>Editar</button></div>
                </>
              )}
            </div>
          </div>
        ))}
      </section>
      {editIndex !== null && records[catalogue][editIndex] && (
        <CatalogueFormModal
          catalogue={catalogue}
          availableStages={records.Etapas.map((stage) => stage.name)}
          onCreateStage={(stage) => setRecords((current) => ({ ...current, Etapas: [...current.Etapas, stage] }))}
          initial={records[catalogue][editIndex]}
          onClose={() => setEditIndex(null)}
          onSave={(record) => {
            setRecords((current) => ({ ...current, [catalogue]: current[catalogue].map((item, i) => (i === editIndex ? record : item)) }));
            setEditIndex(null);
            showToast(`${record.name} atualizado.`);
          }}
        />
      )}
      {formOpen && (
        <CatalogueFormModal
          catalogue={catalogue}
          availableStages={records.Etapas.map((stage) => stage.name)}
          onCreateStage={(stage) => setRecords((current) => ({ ...current, Etapas: [...current.Etapas, stage] }))}
          onClose={() => setFormOpen(false)}
          onSave={(record) => {
            setRecords((current) => ({ ...current, [catalogue]: [record, ...current[catalogue]] }));
            setFormOpen(false);
            showToast(`${record.name} adicionado a ${catalogue.toLowerCase()}.`);
          }}
        />
      )}
    </>
  );
}

function FileUploadModal({
  title = "Carregar ficheiros",
  onClose,
  onUpload,
}: {
  title?: string;
  onClose: () => void;
  onUpload: (count: number, files: string[]) => void;
}) {
  const [files, setFiles] = useState<string[]>([]);
  const [visibility, setVisibility] = useState("Interno");
  const [category, setCategory] = useState("Ficheiro de produção");
  const addFiles = (list: FileList | null) => {
    if (!list) return;
    setFiles((current) => [...new Set([...current, ...Array.from(list).map((file) => file.name)])]);
  };
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal modal--wide" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal__header">
          <div><span className="eyebrow">DOCUMENTAÇÃO</span><h2>{title}</h2></div>
          <button className="modal__close" onClick={onClose} aria-label="Fechar">×</button>
        </div>
        <p>Adicione STL, fotografias ou documentos. Os ficheiros permanecem apenas nesta simulação.</p>
        <label
          className="file-drop"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            addFiles(event.dataTransfer.files);
          }}
        >
          <input type="file" multiple accept=".stl,.jpg,.jpeg,.png,.pdf,.zip" onChange={(event) => addFiles(event.target.files)} />
          <span className="file-drop__icon">＋</span>
          <strong>Arraste os ficheiros para aqui</strong>
          <small>ou clique para procurar · STL, JPG, PNG, PDF ou ZIP · máximo 100 MB</small>
        </label>
        {files.length > 0 && (
          <div className="upload-list">
            {files.map((file) => (
              <div key={file}><span className="upload-list__type">{file.split(".").pop()?.toUpperCase()}</span><p><strong>{file}</strong><small>Pronto para adicionar</small></p><button onClick={() => setFiles((current) => current.filter((item) => item !== file))} aria-label={`Remover ${file}`}>×</button></div>
            ))}
          </div>
        )}
        <div className="field-grid">
          <SelectField label="Categoria" value={category} onChange={setCategory} options={["Ficheiro de produção", "Fotografia clínica", "Prescrição", "Outro documento"]} />
          <SelectField label="Visibilidade" value={visibility} onChange={setVisibility} options={["Interno", "Partilhado com o cliente"]} />
        </div>
        <div className="modal__notice"><strong>{visibility === "Interno" ? "Visível apenas no laboratório" : "Visível para o cliente"}</strong><span>{visibility === "Interno" ? "Este conteúdo não será apresentado na área do cliente." : "O cliente poderá consultar e descarregar este conteúdo."}</span></div>
        <div className="modal__actions"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button disabled={files.length === 0} onClick={() => onUpload(files.length, files)}>Adicionar {files.length || ""} ficheiro{files.length === 1 ? "" : "s"}</Button></div>
      </section>
    </div>
  );
}

function ClientDetailModal({
  client,
  onClose,
  onEdit,
}: {
  client: ClientRecord;
  onClose: () => void;
  onEdit: () => void;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal modal--form client-detail-modal" role="dialog" aria-modal="true" aria-label={`Detalhes de ${client.name}`}>
        <div className="modal__header">
          <div><span className="eyebrow">CLIENTE · {client.id}</span><h2>{client.name}</h2></div>
          <button type="button" className="modal__close" onClick={onClose}>×</button>
        </div>
        <div className="client-detail-status"><StatusBadge status={client.status === "Ativo" ? "Em produção" : "Por aprovar"} /><span>{client.type}</span></div>
        <dl className="data-grid client-detail-data">
          <div><dt>NIF</dt><dd>{client.nif}</dd></div>
          <div><dt>Email principal</dt><dd>{client.email}</dd></div>
          <div><dt>Telefone</dt><dd>{client.phone || "Não indicado"}</dd></div>
          <div><dt>Morada</dt><dd>{client.address || "Não indicada"}</dd></div>
        </dl>
        <div className="modal__actions"><Button variant="secondary" onClick={onClose}>Fechar</Button><Button onClick={onEdit}>Editar cliente</Button></div>
      </section>
    </div>
  );
}

function ClientFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial?: ClientRecord;
  onClose: () => void;
  onSave: (client: ClientRecord) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState(initial?.type ?? "Clínica");
  const [nif, setNif] = useState(initial?.nif ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [status, setStatus] = useState(initial?.status ?? "Por verificar");
  const [submitted, setSubmitted] = useState(false);
  const invalid = !name.trim() || !nif.trim() || !email.trim();
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="modal modal--form client-form-modal" onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (!invalid) {
          onSave({
            id: initial?.id ?? `CLI-${Date.now()}`,
            name: name.trim(),
            type,
            nif: nif.trim(),
            email: email.trim(),
            phone: phone.trim(),
            address: address.trim(),
            status,
            jobs: initial?.jobs ?? 0,
          });
        }
      }}>
        <div className="modal__header"><div><span className="eyebrow">ADMINISTRAÇÃO</span><h2>{initial ? "Editar cliente" : "Adicionar cliente"}</h2></div><button type="button" className="modal__close" onClick={onClose}>×</button></div>
        <p>{initial ? "Atualize os dados da entidade." : "Registe os dados da nova entidade."}</p>
        <div className="field-grid">
          <Field label="Nome da entidade *" value={name} onChange={setName} placeholder="Ex.: Clínica Horizonte" error={submitted && !name.trim() ? "Indique o nome do cliente." : undefined} />
          <SelectField label="Tipo de cliente" value={type} onChange={setType} options={["Clínica", "Consultório", "Dentista independente", "Outra entidade"]} />
          <Field label="NIF *" value={nif} onChange={setNif} placeholder="000 000 000" error={submitted && !nif.trim() ? "Indique o NIF." : undefined} />
          <Field label="Email principal *" value={email} onChange={setEmail} placeholder="geral@clinica.pt" type="email" error={submitted && !email.trim() ? "Indique um email válido." : undefined} />
          <Field label="Telefone" value={phone} onChange={setPhone} placeholder="+351 210 000 000" />
          <SelectField label="Estado da conta" value={status} onChange={setStatus} options={["Por verificar", "Ativo", "Inativo"]} />
        </div>
        <Field label="Morada" value={address} onChange={setAddress} placeholder="Rua, número, código postal e localidade" />
        <div className="modal__notice"><strong>Verificação de acesso</strong><span>Contas “Por verificar” não conseguem entrar na plataforma até serem aprovadas por um administrador.</span></div>
        <div className="modal__actions"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit">{initial ? "Guardar alterações" : "Criar cliente"}</Button></div>
      </form>
    </div>
  );
}

function CatalogueFormModal({
  catalogue,
  availableStages,
  onCreateStage,
  initial,
  onClose,
  onSave,
}: {
  catalogue: string;
  availableStages: string[];
  onCreateStage: (stage: CatalogueRecord) => void;
  initial?: CatalogueRecord;
  onClose: () => void;
  onSave: (record: CatalogueRecord) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [stages, setStages] = useState<string[]>(initial?.stages ?? []);
  const [submitted, setSubmitted] = useState(false);
  const [newStageOpen, setNewStageOpen] = useState(false);
  const [newStageName, setNewStageName] = useState("");
  const [newStageDescription, setNewStageDescription] = useState("");
  const [newStageError, setNewStageError] = useState("");
  const descriptionRequired = catalogue === "Etapas";
  const stagesRequired = catalogue === "Tipos de trabalho";
  const moveStage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= stages.length) return;
    setStages((current) => {
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };
  const createStage = () => {
    const trimmedName = newStageName.trim();
    const trimmedDescription = newStageDescription.trim();
    if (!trimmedName || !trimmedDescription) {
      setNewStageError("Preencha o nome e a descrição da nova etapa.");
      return;
    }
    if (availableStages.some((stage) => stage.toLocaleLowerCase("pt-PT") === trimmedName.toLocaleLowerCase("pt-PT"))) {
      setNewStageError("Já existe uma etapa com este nome.");
      return;
    }
    onCreateStage({ name: trimmedName, description: trimmedDescription });
    setStages((current) => [...current, trimmedName]);
    setNewStageName("");
    setNewStageDescription("");
    setNewStageError("");
    setNewStageOpen(false);
  };
  const invalid = !name.trim() || (descriptionRequired && !description.trim()) || (stagesRequired && stages.length === 0);
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className={`modal ${catalogue === "Tipos de trabalho" ? "modal--catalogue" : ""}`} onSubmit={(event) => { event.preventDefault(); setSubmitted(true); if (!invalid) onSave({ name: name.trim(), description: description.trim(), stages: stagesRequired ? stages : undefined }); }}>
        <div className="modal__header"><div><span className="eyebrow">CATÁLOGO · {catalogue.toUpperCase()}</span><h2>{initial ? "Editar registo" : "Novo registo"}</h2></div><button type="button" className="modal__close" onClick={onClose}>×</button></div>
        <p>{catalogue === "Tipos de trabalho" ? "Defina os dados do tipo de trabalho e a sequência de produção utilizada pelo laboratório." : "Este registo ficará disponível nos formulários de criação e edição de trabalhos."}</p>
        <Field label="Nome *" value={name} onChange={setName} placeholder={catalogue === "Cores" ? "Ex.: VITA B1" : catalogue === "Etapas" ? "Ex.: Prova de estrutura" : "Nome do registo"} error={submitted && !name.trim() ? "O nome é obrigatório." : undefined} />
        <label className="field">
          <span className="field__label">Descrição{descriptionRequired ? " *" : ""}</span>
          <textarea className={`input ${submitted && descriptionRequired && !description.trim() ? "input--error" : ""}`} value={description} onChange={(event) => setDescription(event.target.value)} placeholder={catalogue === "Etapas" ? "Descreva o objetivo e o resultado esperado desta etapa…" : "Descrição curta para os utilizadores…"} />
          {submitted && descriptionRequired && !description.trim() && <small className="field__error">A descrição é obrigatória.</small>}
        </label>
        {catalogue === "Tipos de trabalho" && (
          <div className="stage-builder">
            <div className="stage-builder__heading">
              <div><span className="field__label">Etapas de produção *</span><small>Adicione as etapas e organize-as pela ordem de execução.</small></div>
              <div className="stage-builder__tools">
                <label>
                  <span>Adicionar etapa</span>
                  <select
                    value=""
                    onChange={(event) => {
                      if (event.target.value) setStages((current) => [...current, event.target.value]);
                    }}
                  >
                    <option value="">Selecionar…</option>
                    {availableStages.filter((stage) => !stages.includes(stage)).map((stage) => <option key={stage}>{stage}</option>)}
                  </select>
                </label>
                <button type="button" className="stage-builder__new" onClick={() => { setNewStageOpen((current) => !current); setNewStageError(""); }}>+ Criar etapa</button>
              </div>
            </div>
            {newStageOpen && (
              <div className="stage-quick-create">
                <div>
                  <Field label="Nome da nova etapa *" value={newStageName} onChange={setNewStageName} placeholder="Ex.: Prova de estrutura" />
                  <label className="field"><span className="field__label">Descrição *</span><textarea className="input" value={newStageDescription} onChange={(event) => setNewStageDescription(event.target.value)} placeholder="Objetivo e resultado esperado desta etapa…" /></label>
                </div>
                {newStageError && <small className="field__error">{newStageError}</small>}
                <div className="stage-quick-create__actions">
                  <Button variant="ghost" onClick={() => { setNewStageOpen(false); setNewStageError(""); }}>Cancelar</Button>
                  <Button onClick={createStage}>Criar e adicionar</Button>
                </div>
              </div>
            )}
            {stages.length > 0 ? (
              <ol className="stage-sequence">
                {stages.map((stage, index) => (
                  <li key={stage}>
                    <span>{index + 1}</span><strong>{stage}</strong>
                    <div>
                      <button type="button" disabled={index === 0} onClick={() => moveStage(index, -1)} aria-label={`Mover ${stage} para cima`}>↑</button>
                      <button type="button" disabled={index === stages.length - 1} onClick={() => moveStage(index, 1)} aria-label={`Mover ${stage} para baixo`}>↓</button>
                      <button type="button" className="stage-sequence__remove" onClick={() => setStages((current) => current.filter((item) => item !== stage))} aria-label={`Remover ${stage}`}>×</button>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <div className={`stage-sequence__empty ${submitted ? "is-error" : ""}`}>Ainda não existem etapas associadas a este tipo de trabalho.</div>
            )}
            {submitted && stages.length === 0 && <small className="field__error">Adicione pelo menos uma etapa de produção.</small>}
          </div>
        )}
        {catalogue === "Materiais" && <SelectField label="Família" value="Cerâmica" onChange={() => undefined} options={["Cerâmica", "Resina", "Metal", "Outro"]} />}
        <div className="modal__actions"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit">{initial ? "Guardar alterações" : "Adicionar registo"}</Button></div>
      </form>
    </div>
  );
}

