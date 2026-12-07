import { useState } from "react";
import Layout from "../components/backoffice/Layout";
import "./figma.css";

type User = { name: string; email: string; type: string; context: string; role: string; status: string };
type Role = { name: string; description: string; views: number; edits: number };

export default function FuncoesView({ email, users, roles }: { email: string; users: User[]; roles: Role[] }) {
  const [tab, setTab] = useState<"users" | "roles">("users");
  const [search, setSearch] = useState("");
  const filtered = users.filter((user) =>
    `${user.name} ${user.email} ${user.context}`.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <Layout email={email}>
      <div className="fg">
        <div className="page-heading">
          <div>
            <span className="eyebrow">ACESSOS</span>
            <h1>Funções e permissões</h1>
            <p>Acesso de colaboradores e clientes aos dados do laboratório.</p>
          </div>
        </div>
        <div className="access-summary">
          <span><strong>{roles.length}</strong><small>Funções ativas</small></span>
          <span><strong>{users.length}</strong><small>Utilizadores</small></span>
        </div>
        <div className="catalogue-tabs access-tabs">
          <button className={tab === "users" ? "is-active" : ""} onClick={() => setTab("users")}>Utilizadores e funções</button>
          <button className={tab === "roles" ? "is-active" : ""} onClick={() => setTab("roles")}>Funções e permissões</button>
        </div>

        {tab === "users" ? (
          <section className="panel access-panel">
            <div className="access-filters">
              <label className="search-field">
                <span>⌕</span>
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar por nome, email ou contexto…" />
              </label>
              <span>{filtered.length} resultados</span>
            </div>
            <div className="user-role-head"><span>Utilizador</span><span>Tipo e contexto</span><span>Função atribuída</span><span>Estado</span></div>
            <div className="user-role-list">
              {filtered.map((user) => (
                <div className="user-role-row" key={user.email}>
                  <span className="user-identity"><i>{user.name.slice(0, 2).toUpperCase()}</i><span><strong>{user.name}</strong><small>{user.email}</small></span></span>
                  <span><strong>{user.type}</strong><small>{user.context}</small></span>
                  <span><strong>{user.role}</strong></span>
                  <span className={`status status--${user.status === "Ativo" ? "concluído" : "em-espera"}`}>{user.status}</span>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <div className="role-grid">
            {roles.map((role) => (
              <article className="panel role-card" key={role.name}>
                <div className="role-card__top"><span className="role-emblem">{role.name.slice(0, 2).toUpperCase()}</span><span className="status status--concluído">Ativa</span></div>
                <h2>{role.name}</h2>
                <p>{role.description}</p>
                <div className="role-access">
                  <span><strong>{role.views}</strong><small>Consultas</small></span>
                  <span><strong>{role.edits}</strong><small>Edições</small></span>
                  <span><strong>{users.filter((user) => user.role === role.name).length}</strong><small>Utilizadores</small></span>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
