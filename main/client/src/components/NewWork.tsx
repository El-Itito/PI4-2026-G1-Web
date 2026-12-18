import { useContext, useEffect, useState, type ButtonHTMLAttributes, type FormEvent, type HTMLInputTypeAttribute } from "react";
import Odontogram, { type ToothRecord } from "./Odontogram";
import SearchableSelect, { type SearchableOption } from "./SearchableSelect";
import { CSRFTokenContext } from "../contexts";

type WorkNature = "" | "Digital" | "Físico";
type PatientSex = "" | "F" | "M";

interface PhysicalMaterial {
  id: string;
  description: string;
  shippingDate: string;
  additionalInformation: string;
}

interface WorkDraft {
  id: string;
  type: string;
  workTypeId?: string | number;
  teeth: number[];
  toothIds: (string | number)[];
  material: string;
  materialId?: string | number;
  color: string;
  colorId?: string | number;
  additionalInformation: string;
  physicalMaterials: PhysicalMaterial[];
}

interface PendingSubmission {
  workOrderId: number;
  works: WorkDraft[];
  nature: WorkNature;
  nextWorkIndex: number;
}

export interface SubmittedWorkSummary {
  type: string;
  teeth: number[];
}

interface NewWorkProps {
  accountType: unknown;
  userId: unknown;
  workTypes: WorkType[];
  teeth: ToothRecord[];
  materials: SearchableOption[];
  colors: SearchableOption[];
  onCancel: () => void;
  onSubmit: (workOrderId: string, works: SubmittedWorkSummary[]) => void;
}

interface WorkType {
  workTypeId: string | number;
  name: string;
  description: string;
}

interface ClientOption {
  id?: string | number;
  name: string;
}

interface ToastMessage {
  type: "success" | "error";
  text: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireNumericId(value: string | number | undefined, field: string): number {
  if (typeof value === "string" && !value.trim()) {
    throw new Error(`${field} does not have a valid database ID.`);
  }
  const id = typeof value === "number" ? value : Number(value);
  if (!Number.isSafeInteger(id) || id < 0) {
    throw new Error(`${field} does not have a valid database ID.`);
  }
  return id;
}

function hasNumericDatabaseId(value: string | number | undefined): boolean {
  if (typeof value === "string" && !value.trim()) {
    return false;
  }
  const id = Number(value);
  return Number.isSafeInteger(id) && id >= 0;
}

function getResourceId(data: unknown, keys: string[]): number | undefined {
  if (!isRecord(data)) {
    return undefined;
  }

  for (const key of keys) {
    const value = data[key];
    if ((typeof value === "number" && Number.isSafeInteger(value)) ||
        (typeof value === "string" && value.trim() !== "")) {
      const id = Number(value);
      if (Number.isSafeInteger(id) && id >= 0) {
        return id;
      }
    }
  }

  for (const key of ["data", "result", "workOrder", "work_order", "work"]) {
    const id = getResourceId(data[key], keys);
    if (id !== undefined) {
      return id;
    }
  }

  return undefined;
}

async function postJson(url: string, body: Record<string, unknown>, csrfToken: string): Promise<unknown> {
  console.log(`POST ${url} JSON body:`, JSON.stringify(body, null, 2));
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-CSRFToken": csrfToken,
    },
    body: JSON.stringify(body),
  });

  const responseText = await response.text();
  let data: unknown = null;
  if (responseText.trim()) {
    try {
      data = JSON.parse(responseText);
    } catch {
      if (!response.ok) {
        throw new Error(`Request failed (${response.status}): ${responseText.slice(0, 200) || "non-JSON response"}`);
      }
      return null;
    }
  }

  if (!response.ok) {
    const message = isRecord(data)
      ? data.error ?? data.message ?? data.detail
      : undefined;
    throw new Error(typeof message === "string" ? message : `Request failed (${response.status}).`);
  }

  return data;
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
    toothIds: [],
    material: "",
    color: "",
    additionalInformation: "",
    physicalMaterials: [],
  };
}

function getClientName(client: Record<string, unknown>): string | null {
  for (const key of ["name", "clientName", "client_name", "clinicName", "clinic_name", "nome", "nomeCliente", "nome_cliente"]) {
    const value = client[key];
    if (typeof value === "string" && value.trim()) {
      return value.trim();
    }
  }
  return null;
}

function getClientId(client: Record<string, unknown>): string | number | undefined {
  for (const key of ["clientId", "client_id", "clientID"]) {
    const value = client[key];
    if (typeof value === "string" || typeof value === "number") {
      return value;
    }
  }

  const nestedClient = client.client;
  if (isRecord(nestedClient)) {
    const nestedId = nestedClient.clientId ?? nestedClient.client_id ?? nestedClient.id;
    if (typeof nestedId === "string" || typeof nestedId === "number") {
      return nestedId;
    }
  } else if (typeof nestedClient === "string" || typeof nestedClient === "number") {
    return nestedClient;
  }

  for (const key of ["id", "_id"]) {
    const value = client[key];
    if (typeof value === "string" || typeof value === "number") {
      return value;
    }
  }

  return undefined;
}

function getClientOptions(data: unknown): ClientOption[] {
  if (Array.isArray(data)) {
    return data.flatMap((item) => isRecord(item) ? getClientOptions(item) : []);
  }

  if (!isRecord(data)) {
    return [];
  }

  const name = getClientName(data);
  if (name) {
    return [{
      id: getClientId(data),
      name,
    }];
  }

  for (const key of ["clients", "data", "result", "results", "client"]) {
    if (key in data) {
      const clients = getClientOptions(data[key]);
      if (clients.length > 0) {
        return clients;
      }
    }
  }

  return [];
}

export default function NewWork({ accountType, userId, workTypes, teeth, materials, colors, onCancel, onSubmit }: NewWorkProps) {
  const csrfToken = useContext(CSRFTokenContext);
  const [nature, setNature] = useState<WorkNature>("");
  const [clientQuery, setClientQuery] = useState("");
  const [selectedClient, setSelectedClient] = useState<ClientOption | null>(null);
  const [clientOptions, setClientOptions] = useState<ClientOption[]>([]);
  const [clientDropdownOpen, setClientDropdownOpen] = useState(false);
  const [activeClientIndex, setActiveClientIndex] = useState(0);
  const [clientSearchLoading, setClientSearchLoading] = useState(false);
  const [clientSearchError, setClientSearchError] = useState("");
  const [clientLookupError, setClientLookupError] = useState("");
  const [clientLookupLoading, setClientLookupLoading] = useState(false);
  const client = selectedClient?.name ?? "";
  const isClientAccount = typeof accountType === "string" && accountType.toLowerCase() === "client";
  const [dentist, setDentist] = useState("");
  const [patient, setPatient] = useState("");
  const [sex, setSex] = useState<PatientSex>("");
  const [age, setAge] = useState("");
  const [appointment, setAppointment] = useState("");
  const [patientExternalId, setPatientExternalId] = useState("");
  const [works, setWorks] = useState<WorkDraft[]>([createWorkDraft()]);
  const [activeWorkId, setActiveWorkId] = useState(works[0].id);
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingSubmission, setPendingSubmission] = useState<PendingSubmission | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
  useEffect(() => {
    if (!isClientAccount) {
      return;
    }

    if (
      (typeof userId !== "string" && typeof userId !== "number") ||
      !String(userId).trim()
    ) {
      setClientLookupError("Não foi possível identificar o utilizador.");
      console.error("Client lookup failed: user ID is missing from the token.");
      return;
    }

    const controller = new AbortController();
    setClientLookupLoading(true);
    setClientLookupError("");

    async function loadClient() {
      try {
        const response = await fetch(
          `/backoffice/api/clients/by-user-id/${encodeURIComponent(String(userId))}/`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          throw new Error(`Client lookup failed (${response.status}).`);
        }

        const data: unknown = await response.json();
        const [clientOption] = getClientOptions(data);
        if (!clientOption || clientOption.id === undefined) {
          throw new Error("Client lookup returned no client database ID.");
        }

        setSelectedClient(clientOption);
        setClientQuery(clientOption.name);
      } catch (error) {
        if (!controller.signal.aborted) {
          setClientLookupError("Não foi possível carregar os dados do cliente.");
          console.error("Client lookup failed:", error);
        }
      } finally {
        if (!controller.signal.aborted) {
          setClientLookupLoading(false);
        }
      }
    }

    void loadClient();
    return () => controller.abort();
  }, [isClientAccount, userId]);

  useEffect(() => {
    const query = clientQuery.trim();
    if (isClientAccount || !query || selectedClient?.name === query) {
      setClientOptions([]);
      setClientSearchLoading(false);
      setClientSearchError("");
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setClientSearchLoading(true);
      setClientSearchError("");
      try {
        const response = await fetch(
          `/backoffice/api/clients/search/${encodeURIComponent(query)}/`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          throw new Error(`Client search failed (${response.status}).`);
        }

        const data: unknown = await response.json();
        setClientOptions(getClientOptions(data));
        setActiveClientIndex(0);
      } catch (error) {
        if (!controller.signal.aborted) {
          setClientSearchError("Não foi possível pesquisar clientes.");
          setClientOptions([]);
          console.error("Client search failed:", error);
        }
      } finally {
        if (!controller.signal.aborted) {
          setClientSearchLoading(false);
        }
      }
    }, 250);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [clientQuery, isClientAccount, selectedClient]);

  const activeWork = works.find((work) => work.id === activeWorkId) ?? works[0];
  const updateWork = (changes: Partial<typeof activeWork>) => setWorks((current) => current.map((work) => work.id === activeWork.id ? { ...work, ...changes } : work));
  const toggleTooth = (tooth: number) => {
    const record = teeth.find((item) => Number(item.name) === tooth);
    const toothId = record?.toothId;
    if (toothId === undefined) {
      console.error(`Cannot select tooth ${tooth}: database ID is missing.`);
      return;
    }

    setWorks((current) => current.map((work) => {
      if (work.id !== activeWork.id) {
        return work;
      }

      const isSelected = work.teeth.includes(tooth);
      return {
        ...work,
        teeth: isSelected
          ? work.teeth.filter((item) => item !== tooth)
          : [...work.teeth, tooth],
        toothIds: isSelected
          ? work.toothIds.filter((id) => id !== toothId)
          : [...work.toothIds, toothId],
      };
    }));
  };
  const invalid = !selectedClient || !hasNumericDatabaseId(selectedClient.id) || !patient.trim() || !appointment || !nature ||
    works.length === 0 ||
    (age.trim() !== "" && (!Number.isInteger(Number(age)) || Number(age) < 0)) ||
    works.some((work) =>
      !work.type ||
      !hasNumericDatabaseId(work.workTypeId) ||
      !work.material ||
      !hasNumericDatabaseId(work.materialId) ||
      !work.color ||
      !hasNumericDatabaseId(work.colorId) ||
      work.teeth.length === 0 ||
      work.toothIds.length !== work.teeth.length ||
      work.toothIds.some((toothId) => !hasNumericDatabaseId(toothId)) ||
      work.physicalMaterials.some((item) => !item.description.trim() || !item.shippingDate)
    );
  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    setToast(null);
    if (invalid || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    let pending = pendingSubmission;
    try {
      if (!pending) {
        const orderResponse = await postJson("/backoffice/api/work-orders/", {
          clientId: requireNumericId(selectedClient?.id, "Client"),
          patientId: patient.trim(),
          nextAppointmentDate: appointment.split("T", 1)[0],
          patientExternalId: patientExternalId.trim(),
          sex,
          age: age.trim() ? Number(age) : 0,
          creationDateTime: new Date().toISOString(),
        }, csrfToken);
        const workOrderId = getResourceId(orderResponse, [
          "workOrderId",
          "work_order_id",
          "orderId",
          "order_id",
          "id",
        ]);
        if (workOrderId === undefined) {
          throw new Error("Work order was created, but its database ID was missing from the response.");
        }

        pending = {
          workOrderId,
          works: works.map((work) => ({ ...work, teeth: [...work.teeth], toothIds: [...work.toothIds] })),
          nature,
          nextWorkIndex: 0,
        };
        setPendingSubmission(pending);
      }

      for (let index = pending.nextWorkIndex; index < pending.works.length; index += 1) {
        const workOrderId = pending.workOrderId;
        const work = pending.works[index];
        await postJson("/backoffice/api/works/", {
          workOrderId,
          workTypeId: requireNumericId(work.workTypeId, "Work type"),
          materialId: requireNumericId(work.materialId, "Material"),
          status: "Por aprovar",
          colorId: requireNumericId(work.colorId, "Color"),
          additionalInformation: work.additionalInformation,
          nature: pending.nature,
          toothIds: work.toothIds.map((toothId) => requireNumericId(toothId, "Tooth")),
        }, csrfToken);
        pending = { ...pending, nextWorkIndex: index + 1 };
        setPendingSubmission(pending);
      }

      setPendingSubmission(null);
      onSubmit(
        String(pending.workOrderId),
        pending.works.map(({ type, teeth: selectedTeeth }) => ({
          type,
          teeth: selectedTeeth,
        })),
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error while creating the work order.";
      console.error("Work order submission failed:", error);
      const completed = pending?.nextWorkIndex ?? 0;
      const partialMessage = pending
        ? `A encomenda ${pending.workOrderId} já foi criada; ${completed} de ${pending.works.length} trabalhos foram guardados. Submeta novamente para continuar. `
        : "";
      setToast({ type: "error", text: `${partialMessage}${message}` });
    } finally {
      setIsSubmitting(false);
    }
  };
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
      <button className="back-link" disabled={isSubmitting || pendingSubmission !== null} onClick={onCancel}>← Cancelar criação</button>
      <PageHeading eyebrow="NOVO PEDIDO" title="Criar trabalho" description="Preencha a prescrição clínica e indique quando será a próxima consulta." />
      <div className="form-progress"><span className="is-active">1 <small>Identificação</small></span><i /><span className="is-active">2 <small>Trabalho</small></span><i /><span className="is-active">3 <small>Especificações</small></span><i /><span>4 <small>Revisão</small></span></div>
      <form
        className="create-layout"
        onSubmit={handleSubmit}
        aria-busy={isSubmitting}
      >
        <fieldset className="work-form-fields" disabled={isSubmitting || pendingSubmission !== null}>
          <div className="form-main">
          <section className="panel form-section">
            <div className="form-section__number">01</div><div className="form-section__body">
              <div className="section-title"><span className="eyebrow">CONTEXTO</span><h2>Cliente e paciente</h2><p>Identifique a origem do pedido e a pessoa a tratar.</p></div>
              <div className="field-grid">
                <div className="field">
                  <label className="field__label" htmlFor="client-search">Cliente ou clínica</label>
                  <div className="client-autocomplete">
                    <input
                      id="client-search"
                      className="input"
                      role="combobox"
                      aria-autocomplete="list"
                      aria-expanded={clientDropdownOpen && !isClientAccount}
                      aria-controls="client-options"
                      aria-activedescendant={clientDropdownOpen && clientOptions[activeClientIndex]
                        ? `client-option-${encodeURIComponent(String(clientOptions[activeClientIndex].id ?? "missing"))}-${activeClientIndex}`
                        : undefined}
                      aria-busy={clientSearchLoading || clientLookupLoading}
                      value={clientQuery}
                      onFocus={() => setClientDropdownOpen(true)}
                      onBlur={() => setClientDropdownOpen(false)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          setClientDropdownOpen(false);
                        } else if (event.key === "ArrowDown" && clientOptions.length > 0) {
                          event.preventDefault();
                          setActiveClientIndex((index) => Math.min(index + 1, clientOptions.length - 1));
                        } else if (event.key === "ArrowUp" && clientOptions.length > 0) {
                          event.preventDefault();
                          setActiveClientIndex((index) => Math.max(index - 1, 0));
                        } else if (event.key === "Enter" && clientOptions[activeClientIndex]) {
                          event.preventDefault();
                          const option = clientOptions[activeClientIndex];
                          setSelectedClient(option);
                          setClientQuery(option.name);
                          setClientOptions([]);
                          setClientDropdownOpen(false);
                        }
                      }}
                      onChange={(event) => {
                        setClientQuery(event.target.value);
                        setSelectedClient(null);
                        setClientOptions([]);
                        setActiveClientIndex(0);
                        setClientDropdownOpen(true);
                      }}
                      placeholder={isClientAccount ? "A carregar cliente…" : "Pesquisar cliente ou clínica"}
                      disabled={isClientAccount}
                    />
                    {clientDropdownOpen && !isClientAccount && clientQuery.trim() && !selectedClient && (
                      <div className="client-autocomplete__options" id="client-options" role="listbox">
                        {clientSearchLoading && <span className="client-autocomplete__message">A pesquisar clientes…</span>}
                        {!clientSearchLoading && clientOptions.map((option, index) => (
                          <div
                            className={`client-autocomplete__option ${index === activeClientIndex ? "is-active" : ""}`}
                            id={`client-option-${encodeURIComponent(String(option.id ?? "missing"))}-${index}`}
                            key={`${option.id}:${option.name}`}
                            role="option"
                            aria-selected={index === activeClientIndex}
                            onMouseDown={(event) => event.preventDefault()}
                            onMouseEnter={() => setActiveClientIndex(index)}
                            onClick={() => {
                              setSelectedClient(option);
                              setClientQuery(option.name);
                              setClientOptions([]);
                              setClientDropdownOpen(false);
                            }}
                          >
                            {option.name}
                          </div>
                        ))}
                        {!clientSearchLoading && !clientSearchError && clientOptions.length === 0 && (
                          <span className="client-autocomplete__message">Nenhum cliente encontrado.</span>
                        )}
                        {clientSearchError && <span className="client-autocomplete__message">{clientSearchError}</span>}
                      </div>
                    )}
                  </div>
                  {submitted && !selectedClient && <span className="field__error">Selecione um cliente da lista.</span>}
                  {clientLookupLoading && <span className="client-autocomplete__message">A carregar dados do cliente…</span>}
                  {clientLookupError && <span className="field__error">{clientLookupError}</span>}
                </div>
                <Field label="Dentista responsável" value={dentist} onChange={setDentist} placeholder="Nome do dentista" />
                <Field
                  label="Paciente"
                  value={patient}
                  onChange={setPatient}
                  placeholder="Nome ou identificador"
                  error={submitted && !patient.trim() ? "Indique o paciente." : undefined}
                />
                <Field
                  label="Identificador externo do paciente"
                  value={patientExternalId}
                  onChange={setPatientExternalId}
                  placeholder="Opcional"
                />
                <div className="field-grid field-grid--compact">
                  <label className="field">
                    <span className="field__label">Sexo</span>
                    <select
                      className="input"
                      value={sex}
                      onChange={(event) => {
                        const value = event.target.value;
                        setSex(value === "F" || value === "M" ? value : "");
                      }}
                    >
                      <option value="">Selecione…</option>
                      <option value="F">Feminino</option>
                      <option value="M">Masculino</option>
                    </select>
                  </label>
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
              <div className="choice-chips">
                {workTypes.map((workType) => (
                  <button
                    type="button"
                    className={activeWork.type === workType.name ? "selected" : ""}
                    key={workType.workTypeId}
                    title={workType.description}
                    aria-label={`${workType.name}: ${workType.description}`}
                    onClick={() => updateWork({ type: workType.name, workTypeId: workType.workTypeId })}
                  >
                    {activeWork.type === workType.name ? "✓ " : ""}
                    {workType.name}
                  </button>
                ))}
                {workTypes.length === 0 && (
                  <span className="field__error">Não existem tipos de trabalho disponíveis.</span>
                )}
              </div>
              {submitted && !hasNumericDatabaseId(activeWork.workTypeId) && (
                <span className="field__error">Selecione o tipo de trabalho.</span>
              )}
              <span className="field__label nature-label">Natureza do trabalho</span>
              <div className="nature-cards"><button type="button" className={nature === "Digital" ? "selected" : ""} onClick={() => setNature("Digital")}><span>3D</span><strong>Digital</strong><small>Ficheiros STL e fluxo CAD/CAM</small></button><button type="button" className={nature === "Físico" ? "selected" : ""} onClick={() => setNature("Físico")}><span>BOX</span><strong>Físico</strong><small>Impressões ou modelos enviados</small></button></div>
              {submitted && !nature && <span className="field__error">Selecione a natureza do trabalho.</span>}
            </div>
          </section>
          <section className="panel form-section">
            <div className="form-section__number">03</div><div className="form-section__body">
              <div className="section-title"><span className="eyebrow">ODONTOGRAMA · TRABALHO {String.fromCharCode(65 + works.findIndex((work) => work.id === activeWork.id))}</span><h2>Selecione os dentes</h2><p>Esta seleção aplica-se apenas a {activeWork.type}.</p></div>
              <Odontogram selected={activeWork.teeth} onToggle={toggleTooth} teeth={teeth} />
              {submitted && activeWork.teeth.length === 0 && <span className="field__error">Selecione pelo menos um dente para este trabalho.</span>}
            </div>
          </section>
          <section className="panel form-section">
            <div className="form-section__number">04</div><div className="form-section__body">
              <div className="section-title"><span className="eyebrow">DETALHES TÉCNICOS · TRABALHO {String.fromCharCode(65 + works.findIndex((work) => work.id === activeWork.id))}</span><h2>Materiais, cor e ficheiros</h2></div>
              <div className="field-grid">
                <SearchableSelect
                  label="Material"
                  value={activeWork.material}
                  onChange={(material) => updateWork({ material: material.name, materialId: material.id })}
                  options={materials}
                  error={submitted && !hasNumericDatabaseId(activeWork.materialId) ? "Selecione o material." : undefined}
                />
                <SearchableSelect
                  label="Cor"
                  value={activeWork.color}
                  onChange={(color) => updateWork({ color: color.name, colorId: color.id })}
                  options={colors}
                  error={submitted && !hasNumericDatabaseId(activeWork.colorId) ? "Selecione a cor." : undefined}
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
              <label className="field">
                <span className="field__label">Notas e informação adicional</span>
                <textarea
                  className="input"
                  value={activeWork.additionalInformation}
                  onChange={(event) => updateWork({ additionalInformation: event.target.value })}
                  placeholder="Indicações para o laboratório…"
                />
              </label>
            </div>
          </section>
          </div>
        </fieldset>
        <aside className="panel order-summary">
          <span className="eyebrow">RESUMO</span><h2>Novo pedido</h2>
          <dl><div><dt>Cliente</dt><dd>{client.trim() || "Por preencher"}</dd></div><div><dt>Dentista</dt><dd>{dentist.trim() || "Por indicar"}</dd></div><div><dt>Paciente</dt><dd>{patient || "Por preencher"}</dd></div><div><dt>Trabalhos incluídos</dt><dd>{works.length}</dd></div>{works.map((work, index) => <div key={work.id}><dt>Trabalho {String.fromCharCode(65 + index)}</dt><dd>{work.type || "Tipo por selecionar"} · {work.teeth.join(", ") || "Sem dentes"}<small>{work.material || "Material por selecionar"} · {work.color || "Cor por selecionar"}{nature === "Físico" ? ` · ${work.physicalMaterials.length} materiais enviados` : ""}</small></dd></div>)}<div><dt>Natureza</dt><dd>{nature || "Por indicar"}</dd></div><div><dt>Próxima consulta</dt><dd>{appointment ? new Date(appointment).toLocaleString("pt-PT", { dateStyle: "short", timeStyle: "short" }).replace(",", " ·") : "Por indicar"}</dd></div></dl>
          {submitted && invalid && <div className="form-alert">Reveja os campos assinalados antes de submeter.</div>}
          {submitted && selectedClient && !hasNumericDatabaseId(selectedClient.id) && (
            <div className="form-alert">O cliente selecionado não tem um ID de base de dados.</div>
          )}
          {submitted && age.trim() !== "" && (!Number.isInteger(Number(age)) || Number(age) < 0) && (
            <div className="form-alert">Indique uma idade inteira válida.</div>
          )}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "A guardar…" : pendingSubmission ? "Continuar criação" : "Submeter trabalho"}
          </Button>
          <Button variant="ghost" onClick={onCancel} disabled={isSubmitting || pendingSubmission !== null}>Guardar rascunho</Button>
          {isSubmitting && <small className="summary-note">A criar a encomenda e os trabalhos…</small>}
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
      {toast && (
        <div className={`toast toast--${toast.type}`} role={toast.type === "error" ? "alert" : "status"} aria-live="polite">
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Fechar notificação">×</button>
        </div>
      )}
    </div>
    );
}