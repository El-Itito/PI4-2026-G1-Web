"use client";

import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { useSession } from "@/lib/trabalhos/session";
import { refreshTrabalhos } from "@/lib/trabalhos/store";

const SECTIONS = [
  { kind: "materiais", title: "Materiais" },
  { kind: "cores", title: "Cores" },
];

export default function Materiais() {
  const session = useSession();
  const isAdmin = session.role === "Administrador";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [names, setNames] = useState({ materiais: "", cores: "" });

  useEffect(() => {
    if (!isAdmin) return;
    api("/catalogs").then(setData).catch((problem) => setError(problem.message));
  }, [isAdmin]);

  if (!isAdmin) return <p className="td-hint">Só o administrador pode gerir materiais.</p>;
  if (!data) return <p className="td-loading">{error || "A carregar…"}</p>;

  const add = async (event, kind) => {
    event.preventDefault();
    setError("");
    try {
      setData(await api("/catalogs", { method: "POST", body: { kind, name: names[kind] } }));
      setNames({ ...names, [kind]: "" });
      refreshTrabalhos();
    } catch (problem) {
      setError(problem.message);
    }
  };

  return (
    <div className="td-page">
      <header>
        <span className="td-eyebrow">CATÁLOGOS</span>
        <h1>Materiais e cores</h1>
      </header>
      {error && <p className="td-hint" role="alert">{error}</p>}
      {SECTIONS.map(({ kind, title }) => (
        <section className="td-card" key={kind}>
          <h2>{title}</h2>
          <ul>
            {data[kind].map((item) => <li key={item.id}>{item.name}</li>)}
          </ul>
          <form onSubmit={(event) => add(event, kind)}>
            <label className="td-field">
              <span className="td-label">Novo nome</span>
              <input className="td-input" value={names[kind]} onChange={(event) => setNames({ ...names, [kind]: event.target.value })} required />
            </label>
            <button className="td-button td-button--primary" type="submit">Adicionar</button>
          </form>
        </section>
      ))}
    </div>
  );
}
