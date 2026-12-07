import { useState } from "react";
import Layout from "../components/backoffice/Layout";
import "./figma.css";

type Entry = { name: string; description: string };

export default function CatalogosView({ email, catalogs }: { email: string; catalogs: Record<string, Entry[]> }) {
  const tabs = Object.keys(catalogs);
  const [current, setCurrent] = useState(tabs[0]);

  return (
    <Layout email={email}>
      <div className="fg">
        <div className="page-heading">
          <div>
            <span className="eyebrow">CONFIGURAÇÃO</span>
            <h1>Catálogos do laboratório</h1>
            <p>Referências usadas na criação de trabalhos.</p>
          </div>
        </div>
        <div className="catalogue-tabs">
          {tabs.map((tab) => (
            <button className={current === tab ? "is-active" : ""} key={tab} onClick={() => setCurrent(tab)}>{tab}</button>
          ))}
        </div>
        <section className="panel catalogue-list">
          <div className="catalogue-list__head"><span>Nome</span><span>Descrição</span><span>Estado</span><span /></div>
          {catalogs[current].map((entry) => (
            <div className="catalogue-row" key={entry.name}>
              <strong>{entry.name}</strong>
              <span>{entry.description}</span>
              <span className="status status--concluído">Ativo</span>
              <span />
            </div>
          ))}
        </section>
      </div>
    </Layout>
  );
}
