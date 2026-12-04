"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { useSession } from "@/lib/trabalhos/session";

export default function Colaboradores() {
  const session = useSession();
  const isAdmin = session.role === "Administrador";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ name: "", email: "", role: "" });

  useEffect(() => {
    if (!isAdmin) return;
    api("/team").then(setData).catch((problem) => setError(problem.message));
  }, [isAdmin]);

  if (!isAdmin) return <p className="td-hint">Só o administrador pode gerir colaboradores.</p>;
  if (!data) return <p className="td-loading">{error || "A carregar…"}</p>;

  const change = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    try {
      setData(await api("/team", { method: "POST", body: { ...form, role: form.role || data.roles[0] } }));
      setForm({ name: "", email: "", role: "" });
    } catch (problem) {
      setError(problem.message);
    }
  };

  return (
    <div className="td-page">
      <header>
        <span className="td-eyebrow">ADMINISTRAÇÃO</span>
        <h1>Colaboradores</h1>
      </header>

      <section className="td-card">
        {data.members.map((member) => (
          <div className="td-file-row" key={member.id}>
            <span>{member.name.slice(0, 2).toUpperCase()}</span>
            <p>
              <strong>{member.name}</strong>
              <small>{member.email} · {member.role} · {member.status}</small>
            </p>
          </div>
        ))}
      </section>

      <form className="td-card" onSubmit={submit}>
        <h2>Adicionar colaborador</h2>
        <div className="td-grid">
          <label className="td-field">
            <span className="td-label">Nome</span>
            <input className="td-input" value={form.name} onChange={change("name")} required />
          </label>
          <label className="td-field">
            <span className="td-label">Email</span>
            <input className="td-input" type="email" value={form.email} onChange={change("email")} required />
          </label>
          <label className="td-field">
            <span className="td-label">Função</span>
            <select className="td-input" value={form.role} onChange={change("role")}>
              {data.roles.map((role) => <option key={role}>{role}</option>)}
            </select>
          </label>
        </div>
        {error && <p className="td-hint" role="alert">{error}</p>}
        <button className="td-button td-button--primary" type="submit">Adicionar</button>
      </form>
    </div>
  );
}
