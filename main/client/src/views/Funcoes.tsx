import { useState } from "react";
import { Button, Field, SelectField, PageHeading } from "../backoffice/componentes";
import { type Permission, type LegacyPermission, type RoleDefinition } from "../backoffice/dados";

export const permissionResources = [
  ["Trabalhos", "Ordens de trabalho, consultas e estado"],
  ["Produção", "Etapas, atribuições e histórico"],
  ["Clientes", "Entidades e contactos"],
  ["Colaboradores", "Contas internas e perfis"],
  ["Notas internas", "Notas e anexos privados do laboratório"],
  ["Documentos partilhados", "Conteúdo explicitamente visível ao cliente"],
  ["Comunicação", "Mensagens associadas aos trabalhos"],
  ["Catálogos", "Tipos de trabalho, materiais e cores"],
] as const;

export const normalizePermission = (permission?: LegacyPermission): Permission => {
  const view = permission?.view ?? permission?.read ?? false;
  const create = permission?.create ?? permission?.write ?? false;
  const modify = permission?.modify ?? permission?.write ?? false;
  return {
    create,
    view,
    modify,
  };
};

export const normalizePermissions = (permissions: Record<string, LegacyPermission>) =>
  Object.fromEntries(
    permissionResources.map(([resource]) => [resource, normalizePermission(permissions[resource])]),
  ) as Record<string, Permission>;

export const permissionsFrom = (mode: "all" | "collaborator" | "reception" | "client") =>
  Object.fromEntries(
    permissionResources.map(([resource]) => {
      const base = basePermission(mode, resource);
      return [resource, base];
    }),
  ) as Record<string, Permission>;

export const basePermission = (mode: "all" | "collaborator" | "reception" | "client", resource: string) => {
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

export default function Roles({ showToast }: { showToast: (message: string) => void }) {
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

export function AddCollaboratorModal({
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

export function RolePermissionModal({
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
