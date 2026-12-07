import { useState } from "react";
import { FileUploadModal } from "./DetalheTrabalho";
import { Button, Field, SelectField, PageHeading, Odontogram } from "../backoffice/componentes";
import { type PhysicalMaterial, type SubWork, type WorkDraft, type Order, initialOrders } from "../backoffice/dados";

export default function CreateOrder({ onCancel, onSubmit }: { onCancel: () => void; onSubmit: (order: Order) => void }) {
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
