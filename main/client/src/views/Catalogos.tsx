import { useState } from "react";
import { Button, Field, SelectField, PageHeading } from "../backoffice/componentes";
import { type CatalogueRecord, initialStageRecords, workTypeStages } from "../backoffice/dados";

export default function Catalogues({ showToast }: { showToast: (message: string) => void }) {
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

export function CatalogueFormModal({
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
