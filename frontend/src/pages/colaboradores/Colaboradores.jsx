import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { useSession } from "@/lib/trabalhos/session";
import { Button, Field, Modal, PageHeading } from "./FigmaUi";
import "./figma.css";

const ALL_TYPES = "Todos os tipos";
const ALL_ROLES = "Todas as funções";

/** Funções e permissões. */
export default function Colaboradores() {
  const session = useSession();
  const isAdmin = session.role === "Administrador";
  const [data, setData] = useState(null);
  const [tab, setTab] = useState("users");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState(ALL_TYPES);
  const [roleFilter, setRoleFilter] = useState(ALL_ROLES);
  const [changes, setChanges] = useState({});
  const [editor, setEditor] = useState(null); // { role } ou { role: null } para criar
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    api("/access").then(setData).catch((problem) => setMessage(problem.message));
  }, [isAdmin]);

  if (!isAdmin) return <p>Só o administrador pode gerir funções e permissões.</p>;
  if (!data) return <p>{message || "A carregar…"}</p>;

  const { roles, users, resources } = data;
  const query = search.trim().toLocaleLowerCase("pt-PT");
  const filtered = users.filter(
    (user) =>
      (!query || [user.name, user.email, user.context].some((value) => value.toLocaleLowerCase("pt-PT").includes(query))) &&
      (typeFilter === ALL_TYPES || user.type === typeFilter) &&
      (roleFilter === ALL_ROLES || user.role === roleFilter),
  );
  const reception = users.filter((user) => user.role === "Rececionista").length;

  const saveChanges = async () => {
    try {
      setData(await api("/access/assign", { method: "POST", body: { changes } }));
      setChanges({});
      setMessage("Alterações de acesso guardadas.");
    } catch (problem) {
      setMessage(problem.message);
    }
  };

  return (
    <div className="fg">
      <PageHeading
        eyebrow="ACESSOS"
        title="Funções e permissões"
        description="Controle o acesso de colaboradores e clientes aos dados do laboratório."
        action={
          <div className="heading-actions">
            <Button variant="secondary" onClick={() => setEditor({ role: null })}>+ Criar função</Button>
            <Button onClick={() => setAdding(true)}>+ Adicionar utilizador</Button>
          </div>
        }
      />
      <div className="access-summary">
        <span><strong>{roles.length}</strong><small>Funções ativas</small></span>
        <span><strong>{users.length}</strong><small>Utilizadores</small></span>
        <span><strong>{reception}</strong><small>Com receção</small></span>
        <p role="status"><i /> {message || "O novo acesso é aplicado depois de guardar."}</p>
      </div>
      <div className="catalogue-tabs access-tabs">
        <button className={tab === "users" ? "is-active" : ""} onClick={() => setTab("users")}>Utilizadores e funções</button>
        <button className={tab === "roles" ? "is-active" : ""} onClick={() => setTab("roles")}>Funções e permissões</button>
      </div>

      {tab === "users" ? (
        <section className="panel access-panel">
          <div className="access-toolbar">
            <div>
              <span className="eyebrow">ATRIBUIÇÃO</span>
              <h2>Funções dos utilizadores</h2>
              <p>Altere a função de colaboradores ou clientes. O novo acesso é aplicado após guardar.</p>
            </div>
            <Button disabled={Object.keys(changes).length === 0} onClick={saveChanges}>Guardar alterações</Button>
          </div>
          <div className="access-filters">
            <label className="search-field">
              <span>⌕</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar por nome, email ou contexto…" />
            </label>
            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
              {[ALL_TYPES, "Colaborador", "Cliente"].map((type) => <option key={type}>{type}</option>)}
            </select>
            <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
              <option>{ALL_ROLES}</option>
              {roles.map((role) => <option key={role.id}>{role.name}</option>)}
            </select>
            <span>{filtered.length} resultado{filtered.length === 1 ? "" : "s"}</span>
          </div>
          <div className="user-role-head"><span>Utilizador</span><span>Tipo e contexto</span><span>Função atribuída</span><span>Estado</span></div>
          <div className="user-role-list">
            {filtered.map((user) => (
              <div className="user-role-row" key={user.id}>
                <span className="user-identity"><i>{user.initials}</i><span><strong>{user.name}</strong><small>{user.email}</small></span></span>
                <span><strong>{user.type}</strong><small>{user.context}</small></span>
                <select value={changes[user.id] ?? user.role} onChange={(event) => setChanges({ ...changes, [user.id]: event.target.value })}>
                  {!user.role && <option value="">Sem função</option>}
                  {roles.map((role) => <option key={role.id}>{role.name}</option>)}
                </select>
                <span className={`status status--${user.status === "Ativo" ? "concluído" : "em-espera"}`}>{user.status}</span>
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="access-empty">
                <strong>Nenhum utilizador encontrado</strong>
                <p>Altere a pesquisa ou os filtros selecionados.</p>
                <Button variant="ghost" onClick={() => { setSearch(""); setTypeFilter(ALL_TYPES); setRoleFilter(ALL_ROLES); }}>Limpar filtros</Button>
              </div>
            )}
          </div>
        </section>
      ) : (
        <div className="role-grid">
          {roles.map((role) => {
            const values = Object.values(role.permissions);
            return (
              <article className="panel role-card" key={role.id}>
                <div className="role-card__top"><span className="role-emblem">{role.name.slice(0, 2).toUpperCase()}</span><span className="status status--concluído">Ativa</span></div>
                <h2>{role.name}</h2>
                <p>{role.description}</p>
                <div className="role-access">
                  <span><strong>{values.filter((item) => item.view).length}</strong><small>Consultas</small></span>
                  <span><strong>{values.filter((item) => item.modify).length}</strong><small>Edições</small></span>
                  <span><strong>{role.users}</strong><small>Utilizadores</small></span>
                </div>
                <Button variant="secondary" onClick={() => setEditor({ role })}>{role.protected ? "Ver permissões" : "Ver e editar permissões"}</Button>
              </article>
            );
          })}
        </div>
      )}

      {adding && (
        <AddUser
          roles={roles.filter((role) => role.name !== "Cliente")}
          onClose={() => setAdding(false)}
          onSaved={async (name) => {
            setData(await api("/access"));
            setAdding(false);
            setTab("users");
            setMessage(`${name} foi adicionado como utilizador.`);
          }}
        />
      )}
      {editor && (
        <RoleEditor
          roles={roles}
          resources={resources}
          initial={editor.role}
          onClose={() => setEditor(null)}
          onSaved={(next) => {
            setData(next);
            setMessage(editor.role ? "Permissões da função atualizadas." : "Nova função criada.");
            setEditor(null);
          }}
        />
      )}
    </div>
  );
}

function AddUser({ roles, onClose, onSaved }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState((roles.find((item) => item.name === "Colaborador de laboratório") ?? roles[0])?.name ?? "");
  const [error, setError] = useState("");

  const submit = async () => {
    try {
      await api("/team", { method: "POST", body: { name, email, role } });
      await onSaved(name);
    } catch (problem) {
      setError(problem.message);
    }
  };

  return (
    <Modal eyebrow="NOVO ACESSO" title="Adicionar utilizador" className="modal--wide" onClose={onClose} onSubmit={submit}>
      <p>O utilizador recebe um convite por email para definir a palavra-passe e aceder à área reservada com a função escolhida.</p>
      <div className="role-form-grid" style={{ marginTop: 16 }}>
        <Field label="Nome completo *" value={name} onChange={setName} placeholder="Ex.: Sofia Almeida" />
        <Field label="Email *" type="email" value={email} onChange={setEmail} placeholder="nome@atelier.pt" />
        <label className="field">
          <span className="field__label">Função atribuída</span>
          <select className="input" value={role} onChange={(event) => setRole(event.target.value)}>
            {roles.map((item) => <option key={item.id}>{item.name}</option>)}
          </select>
        </label>
      </div>
      {error && <small className="field__error" role="alert">{error}</small>}
      <div className="modal__actions">
        <Button variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button type="submit">Adicionar utilizador</Button>
      </div>
    </Modal>
  );
}

function RoleEditor({ roles, resources, initial, onClose, onSaved }) {
  const defaultBase = roles.find((role) => role.name === "Colaborador de laboratório") ?? roles[0];
  const locked = Boolean(initial?.protected);
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [base, setBase] = useState(initial?.name ?? defaultBase.name);
  const [permissions, setPermissions] = useState(initial?.permissions ?? defaultBase.permissions);
  const [error, setError] = useState("");

  const toggle = (resource, kind) => {
    setPermissions((current) => {
      const next = { ...current[resource] };
      next[kind] = !next[kind];
      if (kind !== "view" && next[kind]) next.view = true;
      if (kind === "view" && !next.view) {
        next.create = false;
        next.modify = false;
      }
      return { ...current, [resource]: next };
    });
  };

  const submit = async () => {
    if (locked) return;
    try {
      onSaved(await api("/roles", { method: "POST", body: { id: initial?.id, name, description, base, permissions } }));
    } catch (problem) {
      setError(problem.message);
    }
  };

  return (
    <Modal eyebrow="CONTROLO DE ACESSO" title={initial ? `Editar ${initial.name}` : "Criar função"} className="permission-modal" onClose={onClose} onSubmit={submit}>
      <p>{locked ? "A função Administrador tem acesso total permanente e não pode ser alterada." : "Defina o que esta função pode criar, consultar e editar em cada área da plataforma."}</p>
      {locked && (
        <div className="modal__notice">
          <strong>Função protegida</strong>
          <span>Estas permissões são essenciais para a administração da plataforma e estão disponíveis apenas para consulta.</span>
        </div>
      )}
      <div className="role-form-grid">
        <Field label="Nome da função *" value={name} onChange={setName} placeholder="Ex.: Técnico de acabamento" disabled={locked} />
        <label className="field">
          <span className="field__label">Começar a partir de</span>
          <select
            className="input"
            value={base}
            disabled={locked}
            onChange={(event) => {
              setBase(event.target.value);
              const source = roles.find((role) => role.name === event.target.value);
              if (source) setPermissions(source.permissions);
            }}
          >
            {roles.map((role) => <option key={role.id}>{role.name}</option>)}
          </select>
        </label>
      </div>
      <label className="field">
        <span className="field__label">Descrição</span>
        <textarea className="input" disabled={locked} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Descreva as responsabilidades desta função…" />
      </label>
      <div className="permission-heading">
        <div><span className="eyebrow">PERMISSÕES DA BASE DE DADOS</span><h3>Acesso por elemento</h3></div>
        <span><b>Criar</b><b>Consultar</b><b>Editar</b></span>
      </div>
      <div className="permission-matrix">
        {resources.map(([resource, helper]) => (
          <div className="permission-row" key={resource}>
            <span><strong>{resource}</strong><small>{helper}</small></span>
            {["create", "view", "modify"].map((kind) => (
              <label className="permission-check" key={kind}>
                <input
                  type="checkbox"
                  aria-label={`${resource}: ${kind}`}
                  disabled={locked || (kind === "modify" && !permissions[resource]?.view)}
                  checked={Boolean(permissions[resource]?.[kind])}
                  onChange={() => toggle(resource, kind)}
                />
                <i />
              </label>
            ))}
          </div>
        ))}
      </div>
      <div className="permission-legend">
        <span><i /> <b>Criar:</b> adicionar novos registos.</span>
        <span><i /> <b>Consultar:</b> abrir e ler informação existente.</span>
        <span><i /> <b>Editar:</b> alterar registos já criados.</span>
      </div>
      {error && <small className="field__error" role="alert">{error}</small>}
      <div className="modal__actions">
        {locked ? (
          <Button onClick={onClose}>Fechar</Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button type="submit">{initial ? "Guardar permissões" : "Criar função"}</Button>
          </>
        )}
      </div>
    </Modal>
  );
}
