import { useState, type ButtonHTMLAttributes, type HTMLInputTypeAttribute } from "react";

type WorkNature = "" | "Digital" | "Físico";

interface PhysicalMaterial {
  id: string;
  description: string;
  shippingDate: string;
  additionalInformation: string;
}

interface WorkDraft {
  id: string;
  type: string;
  teeth: number[];
  material: string;
  color: string;
  physicalMaterials: PhysicalMaterial[];
}

interface SubWork extends WorkDraft {
  status: string;
  stage: string;
  assignee: string;
}

interface NewWorkSubmission {
  id: string;
  client: string;
  dentist: string;
  patient: string;
  sex: string;
  age: string;
  type: string;
  nature: WorkNature;
  status: string;
  stage: string;
  assignee: string;
  created: string;
  appointment: string;
  urgency: string;
  subWorks: SubWork[];
}

interface NewWorkProps {
  onCancel: () => void;
  onSubmit: (work: NewWorkSubmission) => void;
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: HTMLInputTypeAttribute;
  placeholder?: string;
  error?: string;
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  error,
}: FieldProps) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input
        className="input"
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
      {error && <span className="field__error">{error}</span>}
    </label>
  );
}

interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  error?: string;
}

function SelectField({ label, value, onChange, options, error }: SelectFieldProps) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <select
        className="input"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Selecione…</option>
        {options.map((option) => (
          <option value={option} key={option}>{option}</option>
        ))}
      </select>
      {error && <span className="field__error">{error}</span>}
    </label>
  );
}

interface PageHeadingProps {
  eyebrow: string;
  title: string;
  description: string;
}

function PageHeading({ eyebrow, title, description }: PageHeadingProps) {
  return (
    <header className="page-heading">
      <span className="eyebrow">{eyebrow}</span>
      <h1>{title}</h1>
      <p>{description}</p>
    </header>
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
}

function Button({
  variant = "primary",
  type = "button",
  className = "",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      className={`button button--${variant} ${className}`.trim()}
      type={type}
    />
  );
}

interface OdontogramProps {
  selected: number[];
  onToggle: (tooth: number) => void;
}

const toothNumbers = [
  18, 17, 16, 15, 14, 13, 12, 11,
  21, 22, 23, 24, 25, 26, 27, 28,
  38, 37, 36, 35, 34, 33, 32, 31,
  41, 42, 43, 44, 45, 46, 47, 48,
];

function Odontogram({ selected, onToggle }: OdontogramProps) {
  return (
    <div className="odontogram">
      {toothNumbers.map((tooth) => (
        <button
          className={selected.includes(tooth) ? "selected" : ""}
          key={tooth}
          onClick={() => onToggle(tooth)}
          type="button"
        >
          {tooth}
        </button>
      ))}
    </div>
  );
}

interface FileUploadModalProps {
  title: string;
  onClose: () => void;
  onUpload: (files: string[]) => void;
}

function FileUploadModal({ title, onClose, onUpload }: FileUploadModalProps) {
  const [files, setFiles] = useState<string[]>([]);

  return (
    <div className="modal-backdrop">
      <section className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        <input
          type="file"
          multiple
          onChange={(event) =>
            setFiles(Array.from(event.target.files ?? []).map((file) => file.name))
          }
        />
        <Button onClick={onClose} variant="ghost">Cancelar</Button>
        <Button onClick={() => onUpload(files)} disabled={files.length === 0}>
          Adicionar ficheiros
        </Button>
      </section>
    </div>
  );
}

function createWorkDraft(): WorkDraft {
  return {
    id: `NEW-${Date.now()}`,
    type: "",
    teeth: [],
    material: "",
    color: "",
    physicalMaterials: [],
  };
}

export default function NewWork({ onCancel, onSubmit }: NewWorkProps) {
  const [nature, setNature] = useState<WorkNature>("");
  const [client, setClient] = useState("");
  const [dentist, setDentist] = useState("");
  const [patient, setPatient] = useState("");
  const [sex, setSex] = useState("");
  const [age, setAge] = useState("");
  const [appointment, setAppointment] = useState("");
  const [works, setWorks] = useState<WorkDraft[]>([createWorkDraft()]);
  const [activeWorkId, setActiveWorkId] = useState(works[0].id);
  const [submitted, setSubmitted] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
  const activeWork = works.find((work) => work.id === activeWorkId) ?? works[0];
  const updateWork = (changes: Partial<typeof activeWork>) => setWorks((current) => current.map((work) => work.id === activeWork.id ? { ...work, ...changes } : work));
  const toggleTooth = (tooth: number) => updateWork({ teeth: activeWork.teeth.includes(tooth) ? activeWork.teeth.filter((item) => item !== tooth) : [...activeWork.teeth, tooth] });
  const invalid = !client.trim() || !patient.trim() || !appointment || !nature ||
    works.length === 0 ||
    works.some((work) =>
      !work.type ||
      !work.material ||
      !work.color ||
      work.teeth.length === 0 ||
      work.physicalMaterials.some((item) => !item.description.trim() || !item.shippingDate)
    );
  const addWork = () => {
    const work = createWorkDraft();
    setWorks((current) => [...current, work]);
    setActiveWorkId(work.id);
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
    <div>
      <button className="back-link" onClick={onCancel}>← Cancelar criação</button>
      <PageHeading eyebrow="NOVO PEDIDO" title="Criar trabalho" description="Preencha a prescrição clínica e indique quando será a próxima consulta." />
      <div className="form-progress"><span className="is-active">1 <small>Identificação</small></span><i /><span className="is-active">2 <small>Trabalho</small></span><i /><span className="is-active">3 <small>Especificações</small></span><i /><span>4 <small>Revisão</small></span></div>
      <form
        className="create-layout"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
          if (invalid) return;
          const orderId = `ID-${Date.now()}`;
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
            sex,
            age,
            type: subWorks.map((work) => work.type).join(" · "),
            nature,
            status: "Por aprovar",
            stage: "Avaliação inicial",
            assignee: "Não atribuído",
            created: new Date().toLocaleDateString("pt-PT"),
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
              <div className="field-grid">
                <Field
                  label="Cliente ou clínica"
                  value={client}
                  onChange={setClient}
                  placeholder="Nome da clínica"
                  error={submitted && !client.trim() ? "Indique o cliente." : undefined}
                />
                <Field label="Dentista responsável" value={dentist} onChange={setDentist} placeholder="Nome do dentista" />
                <Field
                  label="Paciente"
                  value={patient}
                  onChange={setPatient}
                  placeholder="Nome ou identificador"
                  error={submitted && !patient.trim() ? "Indique o paciente." : undefined}
                />
                <div className="field-grid field-grid--compact">
                  <SelectField label="Sexo" value={sex} onChange={setSex} options={["Feminino", "Masculino", "Outro"]} />
                  <Field label="Idade" type="number" value={age} onChange={setAge} />
                </div>
              </div>
            </div>
          </section>
          <section className="panel form-section">
            <div className="form-section__number">02</div><div className="form-section__body">
              <div className="section-title section-title--action"><div><span className="eyebrow">PRESCRIÇÃO</span><h2>Trabalhos incluídos</h2><p>Cada trabalho terá produção, etapas e responsável independentes.</p></div><Button variant="secondary" onClick={addWork}>+ Adicionar trabalho</Button></div>
              <div className="work-draft-tabs">
                {works.map((work, index) => <button type="button" className={work.id === activeWork.id ? "is-active" : ""} key={work.id} onClick={() => setActiveWorkId(work.id)}><span>{String.fromCharCode(65 + index)}</span><strong>{work.type || "Tipo por selecionar"}</strong><small>{work.teeth.length ? `${work.teeth.length} dente${work.teeth.length === 1 ? "" : "s"}` : "Sem dentes"}</small></button>)}
              </div>
              <div className="work-draft-label"><span className="field__label">Tipo do trabalho {String.fromCharCode(65 + works.findIndex((work) => work.id === activeWork.id))}</span>{works.length > 1 && <button type="button" onClick={removeActiveWork}>Remover este trabalho</button>}</div>
              <div className="choice-chips">{["Coroa", "Goteira", "Faceta", "Ponte", "Prótese acrílica", "Provisório"].map((type) => <button type="button" className={activeWork.type === type ? "selected" : ""} key={type} onClick={() => updateWork({ type })}>{activeWork.type === type ? "✓ " : ""}{type}</button>)}</div>
              <span className="field__label nature-label">Natureza do trabalho</span>
              <div className="nature-cards"><button type="button" className={nature === "Digital" ? "selected" : ""} onClick={() => setNature("Digital")}><span>3D</span><strong>Digital</strong><small>Ficheiros STL e fluxo CAD/CAM</small></button><button type="button" className={nature === "Físico" ? "selected" : ""} onClick={() => setNature("Físico")}><span>BOX</span><strong>Físico</strong><small>Impressões ou modelos enviados</small></button></div>
              {submitted && !nature && <span className="field__error">Selecione a natureza do trabalho.</span>}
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
              <div className="field-grid">
                <SelectField
                  label="Material"
                  value={activeWork.material}
                  onChange={(material) => updateWork({ material })}
                  options={["Zircónia multicamada", "Dissilicato de lítio", "PMMA"]}
                  error={submitted && !activeWork.material ? "Selecione o material." : undefined}
                />
                <SelectField
                  label="Cor"
                  value={activeWork.color}
                  onChange={(color) => updateWork({ color })}
                  options={["VITA A1", "VITA A2", "VITA A3", "Transparente"]}
                  error={submitted && !activeWork.color ? "Selecione a cor." : undefined}
                />
                <Field label="Próxima consulta *" type="datetime-local" value={appointment} onChange={setAppointment} error={submitted && !appointment ? "Indique a próxima consulta." : undefined} />
              </div>
              {nature === "Digital" ? (
                <>
                  <button type="button" className="upload-zone" onClick={() => setUploadOpen(true)}>
                    <span>STL</span><strong>{uploadedFiles.length ? `${uploadedFiles.length} ficheiro(s) selecionado(s)` : "Adicionar ficheiros digitais"}</strong>
                    <small>{uploadedFiles.length ? uploadedFiles.join(" · ") : "STL, fotografias e documentos · máximo 100 MB"}</small>
                  </button>
                  {uploadedFiles.length > 0 && <Button variant="ghost" onClick={() => setUploadOpen(true)}>Gerir ficheiros</Button>}
                </>
              ) : nature === "Físico" ? (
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
                              <Field label="Descrição *" value={item.description} onChange={(description) => updatePhysicalMaterial(item.id, { description })} placeholder="Descrição do material" error={submitted && !item.description.trim() ? "Indique o material enviado." : undefined} />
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
              ) : (
                <div className="physical-material-editor__empty">
                  Selecione a natureza do trabalho para continuar.
                </div>
              )}
              <label className="field"><span className="field__label">Notas e informação adicional</span><textarea className="input" placeholder="Indicações para o laboratório…" /></label>
            </div>
          </section>
        </div>
        <aside className="panel order-summary">
          <span className="eyebrow">RESUMO</span><h2>Novo pedido</h2>
          <dl><div><dt>Cliente</dt><dd>{client.trim() || "Por preencher"}</dd></div><div><dt>Dentista</dt><dd>{dentist.trim() || "Por indicar"}</dd></div><div><dt>Paciente</dt><dd>{patient || "Por preencher"}</dd></div><div><dt>Trabalhos incluídos</dt><dd>{works.length}</dd></div>{works.map((work, index) => <div key={work.id}><dt>Trabalho {String.fromCharCode(65 + index)}</dt><dd>{work.type || "Tipo por selecionar"} · {work.teeth.join(", ") || "Sem dentes"}<small>{work.material || "Material por selecionar"} · {work.color || "Cor por selecionar"}{nature === "Físico" ? ` · ${work.physicalMaterials.length} materiais enviados` : ""}</small></dd></div>)}<div><dt>Natureza</dt><dd>{nature || "Por indicar"}</dd></div><div><dt>Próxima consulta</dt><dd>{appointment ? new Date(appointment).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" }).replace(",", " ·") : "Por indicar"}</dd></div></dl>
          {submitted && invalid && <div className="form-alert">Reveja os campos assinalados antes de submeter.</div>}
          <Button type="submit">Submeter trabalho</Button><Button variant="ghost" onClick={onCancel}>Guardar rascunho</Button>
          <small className="summary-note">Esta ação simula a submissão. Não será enviado qualquer email.</small>
        </aside>
      </form>
      {uploadOpen && (
        <FileUploadModal
          title="Adicionar ficheiros ao pedido"
          onClose={() => setUploadOpen(false)}
          onUpload={(files) => {
            setUploadedFiles((current) => [...current, ...files]);
            setUploadOpen(false);
          }}
        />
      )}
    </div>
    );
}