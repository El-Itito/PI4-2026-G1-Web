import { useEffect, useState } from "react";
import { api } from "@/services/api";
import { useSession } from "@/lib/trabalhos/session";
import { refreshTrabalhos } from "@/lib/trabalhos/store";
import { Button, Field, Modal, PageHeading } from "@/pages/colaboradores/FigmaUi";
import "@/pages/colaboradores/figma.css";

const TABS = ["Tipos de trabalho", "Etapas", "Materiais", "Cores"];

/** Catálogos do laboratório. */
export default function Materiais() {
  const session = useSession();
  const isAdmin = session.role === "Administrador";
  const [records, setRecords] = useState(null);
  const [catalogue, setCatalogue] = useState(TABS[0]);
  const [form, setForm] = useState(null); // { record } ou { record: null } para criar
  const [menu, setMenu] = useState(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    api("/catalogs").then(setRecords).catch((problem) => setMessage(problem.message));
  }, [isAdmin]);

  if (!isAdmin) return <p>Só o administrador pode gerir os catálogos.</p>;
  if (!records) return <p>{message || "A carregar…"}</p>;

  const saved = (next) => {
    setRecords(next);
    refreshTrabalhos();
  };

  return (
    <div className="fg">
      <PageHeading
        eyebrow="CONFIGURAÇÃO"
        title="Catálogos do laboratório"
        description="Gerir referências usadas na criação de trabalhos."
        action={<Button onClick={() => setForm({ record: null })}>+ Novo registo</Button>}
      />
      <p role="status">{message}</p>
      <div className="catalogue-tabs">
        {TABS.map((tab) => (
          <button className={catalogue === tab ? "is-active" : ""} key={tab} onClick={() => { setCatalogue(tab); setMenu(null); }}>{tab}</button>
        ))}
      </div>
      <section className="panel catalogue-list">
        <div className="catalogue-list__head"><span>Nome</span><span>Descrição</span><span>Estado</span><span /></div>
        {records[catalogue].map((record) => (
          <div className="catalogue-row" key={record.id}>
            <strong>{record.name}</strong>
            <span>{record.stages?.length ? `${record.description} · ${record.stages.length} etapas` : record.description}</span>
            <span className="status status--concluído">Ativo</span>
            <div className="row-menu">
              <button aria-label={`Ações para ${record.name}`} aria-expanded={menu === record.id} onClick={() => setMenu(menu === record.id ? null : record.id)}>•••</button>
              {menu === record.id && (
                <>
                  <div className="row-menu__scrim" onClick={() => setMenu(null)} />
                  <div className="row-menu__popover">
                    <button onClick={() => { setForm({ record }); setMenu(null); }}>Editar</button>
                  </div>
                </>
              )}
            </div>
          </div>
        ))}
      </section>
      {form && (
        <CatalogueForm
          catalogue={catalogue}
          availableStages={records.Etapas.map((stage) => stage.name)}
          initial={form.record}
          onStageCreated={saved}
          onClose={() => setForm(null)}
          onSaved={(next, name) => {
            saved(next);
            setMessage(form.record ? `${name} atualizado.` : `${name} adicionado.`);
            setForm(null);
          }}
        />
      )}
    </div>
  );
}

function CatalogueForm({ catalogue, availableStages, initial, onStageCreated, onClose, onSaved }) {
  const isType = catalogue === "Tipos de trabalho";
  const [name, setName] = useState(initial?.name ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [stages, setStages] = useState(initial?.stages ?? []);
  const [newStage, setNewStage] = useState(null); // { name, description }
  const [error, setError] = useState("");

  const move = (index, direction) => {
    const next = [...stages];
    [next[index], next[index + direction]] = [next[index + direction], next[index]];
    setStages(next);
  };

  const createStage = async () => {
    try {
      onStageCreated(await api("/catalogs", { method: "POST", body: { catalogue: "Etapas", ...newStage } }));
      setStages([...stages, newStage.name.trim()]);
      setNewStage(null);
      setError("");
    } catch (problem) {
      setError(problem.message);
    }
  };

  const submit = async () => {
    try {
      const next = await api("/catalogs", { method: "POST", body: { catalogue, id: initial?.id, name, description, stages } });
      onSaved(next, name);
    } catch (problem) {
      setError(problem.message);
    }
  };

  return (
    <Modal eyebrow={`CATÁLOGO · ${catalogue.toUpperCase()}`} title={initial ? "Editar registo" : "Novo registo"} className={isType ? "modal--catalogue" : ""} onClose={onClose} onSubmit={submit}>
      <p>{isType ? "Defina os dados do tipo de trabalho e a sequência de produção utilizada pelo laboratório." : "Este registo ficará disponível nos formulários de criação e edição de trabalhos."}</p>
      <Field label="Nome *" value={name} onChange={setName} placeholder={catalogue === "Cores" ? "Ex.: VITA B1" : "Nome do registo"} />
      <label className="field">
        <span className="field__label">Descrição{catalogue === "Etapas" ? " *" : ""}</span>
        <textarea className="input" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Descrição curta para os utilizadores…" />
      </label>
      {isType && (
        <div className="stage-builder">
          <div className="stage-builder__heading">
            <div><span className="field__label">Etapas de produção *</span><small>Adicione as etapas e organize-as pela ordem de execução.</small></div>
            <div className="stage-builder__tools">
              <label>
                <span>Adicionar etapa</span>
                <select value="" onChange={(event) => event.target.value && setStages([...stages, event.target.value])}>
                  <option value="">Selecionar…</option>
                  {availableStages.filter((stage) => !stages.includes(stage)).map((stage) => <option key={stage}>{stage}</option>)}
                </select>
              </label>
              <button type="button" className="stage-builder__new" onClick={() => setNewStage(newStage ? null : { name: "", description: "" })}>+ Criar etapa</button>
            </div>
          </div>
          {newStage && (
            <div className="stage-quick-create">
              <div>
                <Field label="Nome da nova etapa *" value={newStage.name} onChange={(value) => setNewStage({ ...newStage, name: value })} />
                <label className="field">
                  <span className="field__label">Descrição *</span>
                  <textarea className="input" value={newStage.description} onChange={(event) => setNewStage({ ...newStage, description: event.target.value })} />
                </label>
              </div>
              <div className="stage-quick-create__actions">
                <Button variant="ghost" onClick={() => setNewStage(null)}>Cancelar</Button>
                <Button onClick={createStage}>Criar e adicionar</Button>
              </div>
            </div>
          )}
          {stages.length > 0 ? (
            <ol className="stage-sequence">
              {stages.map((stage, index) => (
                <li key={stage}>
                  <span>{index + 1}</span>
                  <strong>{stage}</strong>
                  <div>
                    <button type="button" disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Mover ${stage} para cima`}>↑</button>
                    <button type="button" disabled={index === stages.length - 1} onClick={() => move(index, 1)} aria-label={`Mover ${stage} para baixo`}>↓</button>
                    <button type="button" className="stage-sequence__remove" onClick={() => setStages(stages.filter((item) => item !== stage))} aria-label={`Remover ${stage}`}>×</button>
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <div className="stage-sequence__empty">Ainda não existem etapas associadas a este tipo de trabalho.</div>
          )}
        </div>
      )}
      {error && <small className="field__error" role="alert">{error}</small>}
      <div className="modal__actions">
        <Button variant="secondary" onClick={onClose}>Cancelar</Button>
        <Button type="submit">{initial ? "Guardar alterações" : "Adicionar registo"}</Button>
      </div>
    </Modal>
  );
}
