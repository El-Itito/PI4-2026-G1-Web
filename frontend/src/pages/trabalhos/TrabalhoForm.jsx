"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { colors, fileCategories, materials, workTypes } from "@/lib/trabalhos/catalog";
import { can, canEditOrder, canSeeOrder } from "@/lib/trabalhos/permissions";
import { newId } from "@/lib/trabalhos/seed";
import { useSession } from "@/lib/trabalhos/session";
import { createOrder, updateOrder, useTrabalhos } from "@/lib/trabalhos/store";
import { Field, Odontograma, Panel, SelectField, TextArea, formatSize } from "./TrabalhoUi";

const OTHER = "Outro…";
const letter = (index) => String.fromCharCode(65 + index);

function toLocalInput(iso) {
  const date = new Date(iso);
  const pad = (value) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function blankWork() {
  return { key: newId("W"), type: "Coroa", teeth: [], material: materials[0], color: colors[1], physicalMaterials: [] };
}

export default function TrabalhoForm({ orderId }) {
  const data = useTrabalhos();
  const session = useSession();
  const editing = Boolean(orderId);
  const order = data?.orders.find((item) => item.id === orderId);

  if (!data) return <p className="td-loading" aria-busy="true">A carregar…</p>;

  if (editing && (!order || !canSeeOrder(session, order))) {
    return <Blocked title="Trabalho não encontrado" text="Este trabalho não existe ou não tem acesso a ele." />;
  }
  if (editing && order && !canEditOrder(session, order)) {
    return <Blocked title="Sem permissão para editar" text="O seu perfil não pode editar este trabalho." back={`/trabalhos/${order.id}`} />;
  }
  if (!editing && !can(session.role, "order.create")) {
    return <Blocked title="Sem permissão para criar trabalhos" text="O perfil Colaborador não cria trabalhos." />;
  }

  // `key` força o estado inicial correto ao trocar de perfil/trabalho.
  return <FormBody key={`${orderId ?? "novo"}-${session.role}`} order={order} clients={data.clients} />;
}

function Blocked({ title, text, back = "/trabalhos" }) {
  return (
    <div className="td-page">
      <div className="td-empty">
        <strong>{title}</strong>
        <p>{text}</p>
        <Link className="td-button td-button--secondary" href={back}>
          Voltar
        </Link>
      </div>
    </div>
  );
}

function FormBody({ order, clients }) {
  const router = useRouter();
  const session = useSession();
  const isClient = session.role === "Cliente";
  const editing = Boolean(order);
  // Depois de aceite, a estrutura (tipos e nº de trabalhos) fica bloqueada.
  const structureLocked = editing && order?.status !== "Por aprovar";

  // Só clientes ativos recebem novos pedidos (o atual mantém-se ao editar).
  const clientNames = clients.filter((item) => item.status === "Ativo" || item.name === order?.client).map((item) => item.name);
  const [client, setClient] = useState(order?.client ?? (isClient ? session.user : (clientNames[0] ?? "")));
  const knownDentists = clients.find((item) => item.name === client)?.dentists.map((dentist) => dentist.name) ?? [];
  const initialDentist = order?.dentist ?? "";
  const [dentistChoice, setDentistChoice] = useState(
    !initialDentist ? "" : knownDentists.includes(initialDentist) ? initialDentist : OTHER,
  );
  const [dentistOther, setDentistOther] = useState(initialDentist && !knownDentists.includes(initialDentist) ? initialDentist : "");
  const [patient, setPatient] = useState(order?.patient ?? "");
  const [sex, setSex] = useState(order?.patientSex ?? "");
  const [age, setAge] = useState(order ? String(order.patientAge) : "");
  const [nature, setNature] = useState(order?.nature ?? "Digital");
  const [appointment, setAppointment] = useState(order ? toLocalInput(order.appointmentAt) : "");
  const [works, setWorks] = useState(() =>
    order
      ? order.subWorks.map((work) => ({
          key: work.id,
          id: work.id,
          type: work.type,
          teeth: work.teeth,
          material: work.material,
          color: work.color,
          physicalMaterials: work.physicalMaterials,
        }))
      : [blankWork()],
  );
  const [activeKey, setActiveKey] = useState(works[0].key);
  const [note, setNote] = useState("");
  const [pickedFiles, setPickedFiles] = useState([]);
  const [fileCategory, setFileCategory] = useState(fileCategories[0]);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState("");

  const dentist = dentistChoice === OTHER ? dentistOther.trim() : dentistChoice;
  const active = works.find((work) => work.key === activeKey) ?? works[0];
  const activeIndex = works.findIndex((work) => work.key === active.key);

  const updateActive = (changes) =>
    setWorks((current) => current.map((work) => (work.key === active.key ? { ...work, ...changes } : work)));
  const toggleTooth = (tooth) =>
    setWorks((current) =>
      current.map((work) =>
        work.key !== active.key
          ? work
          : { ...work, teeth: work.teeth.includes(tooth) ? work.teeth.filter((item) => item !== tooth) : [...work.teeth, tooth] },
      ),
    );
  const addWork = () => {
    const created = blankWork();
    setWorks((current) => [...current, created]);
    setActiveKey(created.key);
  };
  const removeActive = () => {
    if (works.length === 1) return;
    const remaining = works.filter((work) => work.key !== active.key);
    setWorks(remaining);
    setActiveKey(remaining[0].key);
  };
  const updateMaterial = (id, changes) =>
    updateActive({ physicalMaterials: active.physicalMaterials.map((item) => (item.id === id ? { ...item, ...changes } : item)) });

  const ageNumber = Number(age);
  const errors = {
    dentist: !dentist ? "Indique o médico dentista." : "",
    patient: !patient.trim() ? "Indique o paciente." : "",
    sex: !sex ? "Indique o sexo." : "",
    age: age === "" || !Number.isInteger(ageNumber) || ageNumber < 0 || ageNumber > 120 ? "Idade inválida." : "",
    appointment: !appointment ? "Indique a próxima consulta." : "",
  };
  const workProblems = works.map((work) => ({
    teeth: work.teeth.length === 0,
    materials: nature === "Físico" && work.physicalMaterials.some((item) => !item.description.trim() || !item.shippingDate),
  }));
  const invalid = Object.values(errors).some(Boolean) || workProblems.some((problem) => problem.teeth || problem.materials);

  const submit = (event) => {
    event.preventDefault();
    setSubmitted(true);
    setServerError("");
    if (invalid) return;
    const input = {
      client,
      dentist,
      patient,
      patientSex: sex,
      patientAge: ageNumber,
      nature,
      appointment,
      works: works.map((work) => ({
        id: work.id,
        type: work.type,
        teeth: work.teeth,
        material: work.material,
        color: work.color,
        physicalMaterials: work.physicalMaterials,
      })),
      note,
      files: pickedFiles,
    };
    const result = order ? updateOrder(order.id, input, session) : createOrder(input, session);
    if (!result.ok) {
      setServerError(result.error);
      return;
    }
    router.push(`/trabalhos/${order ? order.id : "id" in result ? result.id : ""}`);
  };

  return (
    <div className="td-page">
      <Link className="td-back" href={order ? `/trabalhos/${order.id}` : "/trabalhos"}>
        ← {editing ? "Cancelar edição" : "Cancelar criação"}
      </Link>
      <header className="td-heading">
        <div>
          <span className="td-eyebrow">{editing ? `EDITAR · ${order?.id}` : "NOVO PEDIDO"}</span>
          <h1>{editing ? "Editar trabalho" : "Criar trabalho"}</h1>
          <p>
            {session.role === "Administrador" && !editing
              ? "Está a criar o trabalho em nome de um cliente. O prazo é definido ao aceitar."
              : "Preencha a prescrição clínica e indique quando será a próxima consulta."}
          </p>
        </div>
      </header>

      {structureLocked && (
        <p className="td-notice">
          Este trabalho já foi aceite: só pode alterar dentes, material, cor e dados do paciente. O tipo e o número de trabalhos ficam bloqueados.
        </p>
      )}

      <form className="td-create" onSubmit={submit} noValidate>
        <div className="td-form-main">
          <Panel className="td-section">
            <span className="td-section-number">01</span>
            <div className="td-section-body">
              <div className="td-section-title">
                <span className="td-eyebrow">CONTEXTO</span>
                <h2>Cliente e paciente</h2>
              </div>
              <div className="td-grid">
                <SelectField
                  label="Cliente ou clínica"
                  value={client}
                  disabled={isClient || (editing && order?.status !== "Por aprovar")}
                  options={isClient ? [session.user] : clientNames}
                  onChange={(value) => {
                    setClient(value);
                    setDentistChoice("");
                    setDentistOther("");
                  }}
                />
                <div>
                  <SelectField
                    label="Médico dentista *"
                    value={dentistChoice}
                    placeholder="Selecionar…"
                    options={[...knownDentists, OTHER]}
                    onChange={setDentistChoice}
                    error={submitted && dentistChoice !== OTHER ? errors.dentist : ""}
                  />
                  {dentistChoice === OTHER && (
                    <Field
                      label="Nome do médico dentista *"
                      value={dentistOther}
                      onChange={setDentistOther}
                      placeholder="Ex.: Dr. Pedro Alves"
                      error={submitted ? errors.dentist : ""}
                    />
                  )}
                </div>
                <Field label="Paciente *" value={patient} onChange={setPatient} placeholder="Nome ou identificador" error={submitted ? errors.patient : ""} />
                <div className="td-grid td-grid--compact">
                  <SelectField label="Sexo *" value={sex} placeholder="Selecionar…" options={["Feminino", "Masculino", "Outro"]} onChange={setSex} error={submitted ? errors.sex : ""} />
                  <Field label="Idade *" type="number" min={0} max={120} value={age} onChange={setAge} error={submitted ? errors.age : ""} />
                </div>
              </div>
            </div>
          </Panel>

          <Panel className="td-section">
            <span className="td-section-number">02</span>
            <div className="td-section-body">
              <div className="td-section-title td-section-title--action">
                <div>
                  <span className="td-eyebrow">PRESCRIÇÃO</span>
                  <h2>Trabalhos incluídos</h2>
                  <p>Cada trabalho terá produção, etapas e responsável independentes.</p>
                </div>
                <button type="button" className="td-button td-button--secondary" disabled={structureLocked} onClick={addWork}>
                  + Adicionar trabalho
                </button>
              </div>
              <div className="td-tabs-small" role="tablist">
                {works.map((work, index) => (
                  <button type="button" role="tab" aria-selected={work.key === active.key} className={work.key === active.key ? "is-active" : ""} key={work.key} onClick={() => setActiveKey(work.key)}>
                    <span>{letter(index)}</span>
                    <strong>{work.type}</strong>
                    <small>{work.teeth.length ? `${work.teeth.length} dente${work.teeth.length === 1 ? "" : "s"}` : "Sem dentes"}</small>
                  </button>
                ))}
              </div>
              <div className="td-row-between">
                <span className="td-label">Tipo do trabalho {letter(activeIndex)}</span>
                {works.length > 1 && !structureLocked && (
                  <button type="button" className="td-link-danger" onClick={removeActive}>
                    Remover este trabalho
                  </button>
                )}
              </div>
              <div className="td-chips">
                {workTypes.map((type) => (
                  <button type="button" key={type} disabled={structureLocked} className={active.type === type ? "is-selected" : ""} onClick={() => updateActive({ type })}>
                    {active.type === type ? "✓ " : ""}
                    {type}
                  </button>
                ))}
              </div>
              <span className="td-label td-label--spaced">Natureza do trabalho</span>
              <div className="td-nature">
                {(["Digital", "Físico"]).map((value) => (
                  <button type="button" key={value} className={nature === value ? "is-selected" : ""} onClick={() => setNature(value)}>
                    <span>{value === "Digital" ? "3D" : "BOX"}</span>
                    <strong>{value}</strong>
                    <small>{value === "Digital" ? "Ficheiros STL e fluxo CAD/CAM" : "Impressões ou modelos enviados"}</small>
                  </button>
                ))}
              </div>
            </div>
          </Panel>

          <Panel className="td-section">
            <span className="td-section-number">03</span>
            <div className="td-section-body">
              <div className="td-section-title">
                <span className="td-eyebrow">ODONTOGRAMA · TRABALHO {letter(activeIndex)}</span>
                <h2>Selecione os dentes</h2>
                <p>Esta seleção aplica-se apenas a {active.type}.</p>
              </div>
              <Odontograma selected={active.teeth} onToggle={toggleTooth} />
              {submitted && workProblems.map((problem, index) => problem.teeth && <span className="td-error" key={works[index].key}>Selecione pelo menos um dente no trabalho {letter(index)}.</span>)}
            </div>
          </Panel>

          <Panel className="td-section">
            <span className="td-section-number">04</span>
            <div className="td-section-body">
              <div className="td-section-title">
                <span className="td-eyebrow">DETALHES TÉCNICOS · TRABALHO {letter(activeIndex)}</span>
                <h2>Materiais, cor e prazos</h2>
              </div>
              <div className="td-grid">
                <SelectField label="Material" value={active.material} options={materials} onChange={(material) => updateActive({ material })} />
                <SelectField label="Cor" value={active.color} options={colors} onChange={(color) => updateActive({ color })} />
                <Field label="Próxima consulta *" type="datetime-local" value={appointment} onChange={setAppointment} error={submitted ? errors.appointment : ""} />
              </div>

              {nature === "Físico" ? (
                <div className="td-materials">
                  <div className="td-row-between">
                    <div>
                      <span className="td-label">Materiais enviados pelo cliente</span>
                      <small className="td-hint">Registe cada molde, impressão ou modelo físico.</small>
                    </div>
                    <button
                      type="button"
                      className="td-button td-button--secondary"
                      onClick={() => updateActive({ physicalMaterials: [...active.physicalMaterials, { id: newId("MAT"), description: "", shippingDate: "", additionalInformation: "" }] })}
                    >
                      + Adicionar material
                    </button>
                  </div>
                  {active.physicalMaterials.length === 0 && <div className="td-empty-box">Nenhum material físico adicionado a este trabalho.</div>}
                  {active.physicalMaterials.map((item, index) => (
                    <div className="td-material-row" key={item.id}>
                      <span>{index + 1}</span>
                      <div>
                        <div className="td-grid">
                          <Field label="Descrição *" value={item.description} onChange={(description) => updateMaterial(item.id, { description })} placeholder="Ex.: Molde superior em silicone" error={submitted && !item.description.trim() ? "Indique o material." : ""} />
                          <Field label="Data de envio *" type="date" value={item.shippingDate} onChange={(shippingDate) => updateMaterial(item.id, { shippingDate })} error={submitted && !item.shippingDate ? "Indique a data." : ""} />
                        </div>
                        <Field label="Informação adicional" value={item.additionalInformation} onChange={(additionalInformation) => updateMaterial(item.id, { additionalInformation })} placeholder="Acondicionamento, transportadora…" />
                      </div>
                      <button type="button" aria-label={`Remover material ${index + 1}`} onClick={() => updateActive({ physicalMaterials: active.physicalMaterials.filter((entry) => entry.id !== item.id) })}>
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}

              {!editing && (
                <div className="td-upload">
                  <span className="td-label">{nature === "Digital" ? "Ficheiros digitais (STL) e fotografias" : "Fotografias e documentos"}</span>
                  <div className="td-grid">
                    <SelectField label="Categoria" value={fileCategory} options={fileCategories} onChange={setFileCategory} />
                    <label className="td-field">
                      <span className="td-label">Ficheiros</span>
                      <input
                        className="td-input"
                        type="file"
                        multiple
                        accept=".stl,.jpg,.jpeg,.png,.pdf,.zip"
                        onChange={(event) => {
                          const picked = Array.from(event.target.files ?? []).map((file) => ({ name: file.name, size: file.size, category: fileCategory, raw: file }));
                          setPickedFiles((current) => [...current, ...picked.filter((file) => !current.some((item) => item.name === file.name))]);
                          event.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                  {pickedFiles.length > 0 && (
                    <ul className="td-picked">
                      {pickedFiles.map((file) => (
                        <li key={file.name}>
                          <span>{file.name.split(".").pop()?.toUpperCase()}</span>
                          <p>
                            <strong>{file.name}</strong>
                            <small>{file.category} · {formatSize(file.size)}</small>
                          </p>
                          <button type="button" aria-label={`Remover ${file.name}`} onClick={() => setPickedFiles((current) => current.filter((item) => item.name !== file.name))}>
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <small className="td-hint">Neste protótipo guarda-se apenas o registo dos ficheiros (nome, tipo e tamanho), não o conteúdo.</small>
                </div>
              )}

              {!editing && <TextArea label="Notas e informação adicional" value={note} onChange={setNote} placeholder="Indicações para o laboratório…" />}
            </div>
          </Panel>
        </div>

        <aside className="td-panel td-summary">
          <span className="td-eyebrow">RESUMO</span>
          <h2>{editing ? order?.id : "Novo pedido"}</h2>
          <dl>
            <div><dt>Cliente</dt><dd>{client}</dd></div>
            <div><dt>Dentista</dt><dd>{dentist || "Por indicar"}</dd></div>
            <div><dt>Paciente</dt><dd>{patient || "Por preencher"}{sex && age ? ` · ${sex}, ${age} anos` : ""}</dd></div>
            {works.map((work, index) => (
              <div key={work.key}>
                <dt>Trabalho {letter(index)}</dt>
                <dd>
                  {work.type} · {work.teeth.length ? [...work.teeth].sort((a, b) => a - b).join(", ") : "Sem dentes"}
                  <small>{work.material} · {work.color}{nature === "Físico" ? ` · ${work.physicalMaterials.length} materiais enviados` : ""}</small>
                </dd>
              </div>
            ))}
            <div><dt>Natureza</dt><dd>{nature}</dd></div>
            <div><dt>Próxima consulta</dt><dd>{appointment ? new Date(appointment).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" }) : "Por indicar"}</dd></div>
          </dl>
          {submitted && invalid && <div className="td-alert" role="alert">Reveja os campos assinalados antes de guardar.</div>}
          {serverError && <div className="td-alert" role="alert">{serverError}</div>}
          <button type="submit" className="td-button td-button--primary">{editing ? "Guardar alterações" : "Submeter trabalho"}</button>
          <Link className="td-button td-button--ghost" href={order ? `/trabalhos/${order.id}` : "/trabalhos"}>Cancelar</Link>
        </aside>
      </form>
    </div>
  );
}
