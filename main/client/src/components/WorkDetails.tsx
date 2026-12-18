import { useEffect, useState, type ButtonHTMLAttributes } from "react";
import type { Order, OrderStatus, SubWork } from "./Orders";
import Odontogram from "./Odontogram";
import SearchableSelectBase from "./SearchableSelect";

interface WorkDetailsProps {
  order: Order;
  onBack: () => void;
}

type StageDates = { start?: string; end?: string; planned?: string };
type ExtendedSubWork = SubWork & {
  stageDates?: Record<string, StageDates>;
  nature?: "Digital" | "Físico";
  physicalMaterials?: Array<{ id: string; description: string; shippingDate: string; additionalInformation?: string }>;
};

const stageNames = ["Receção", "Digitalização", "Modelação", "Produção", "Acabamento", "Controlo"];
const laboratoryUsers = [
  { id: 1, name: "Marta Silva" },
  { id: 2, name: "Rui Costa" },
  { id: 3, name: "Ana Lopes" },
];
const TODAY = "2026-08-12";

function stagesForOrderType(type: string) {
  if (/implante/i.test(type)) return ["Receção", "Modelação", "Produção", "Acabamento", "Controlo"];
  return ["Receção", "Digitalização", "Modelação", "Produção", "Acabamento", "Controlo"];
}

function subWorksForOrder(order: Order): ExtendedSubWork[] {
  return (order.subWorks ?? [{
    id: `${order.id}-A`,
    type: order.type,
    teeth: [],
    material: "—",
    color: "—",
    status: order.status,
    stage: order.stage,
    assignee: order.assignee,
  }] as ExtendedSubWork[]);
}

function doneStages(work: ExtendedSubWork) {
  return work.done ?? [];
}

function createdToIso(value: string) {
  const match = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return match ? `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}` : "2026-08-02";
}

function addDays(value: string, days: number) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatDay(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("pt-PT", { day: "2-digit", month: "short" });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pick(record: unknown, keys: string[], fallback: unknown = undefined): unknown {
  if (!isRecord(record)) return fallback;
  for (const key of keys) {
    if (record[key] !== undefined && record[key] !== null) return record[key];
  }
  return fallback;
}

function formatApiDate(value: unknown) {
  if (typeof value !== "string" || !value) return "—";
  const date = value.slice(0, 10);
  const match = date.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : value;
}

function normalizeWorkStatus(value: unknown): OrderStatus | null {
  if (typeof value !== "string") return null;
  const status = value.trim().toLowerCase();
  if (["concluído", "concluido", "completed", "finished"].includes(status)) return "Concluído";
  if (["em espera", "em-espera", "on_hold", "on hold", "standby"].includes(status)) return "Em espera";
  if (["em produção", "em producao", "em-produção", "in_progress", "in progress", "producing"].includes(status)) return "Em produção";
  if (["por aprovar", "pending", "awaiting approval"].includes(status)) return "Por aprovar";
  return null;
}

function catalogName(data: unknown, idKeys: string[], nameKeys: string[], id: unknown) {
  if (!Array.isArray(data) || id === undefined || id === null) return undefined;
  const record = data.find((item) => isRecord(item) && idKeys.some((key) => String(pick(item, [key])) === String(id)));
  if (!isRecord(record)) return undefined;
  const name = pick(record, nameKeys);
  return typeof name === "string" ? name : undefined;
}

function acceptanceChanges(order: Order): Partial<Order> {
  return { status: "Em produção", stage: order.stage || "Receção" };
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
}

function Button({ variant = "primary", type = "button", className = "", ...props }: ButtonProps) {
  return <button {...props} type={type} className={`button button--${variant} ${className}`.trim()} />;
}

function StatusBadge({ status, simple = false }: { status: OrderStatus; simple?: boolean }) {
  if (simple) {
    return <span className={`status status--${status === "Concluído" ? "concluído" : "em-produção"}`}>{status === "Concluído" ? "Concluído" : "Em curso"}</span>;
  }
  return <span className={`status status--${status.toLowerCase().replace(/ /g, "-")}`}>{status}</span>;
}

function SearchableSelect({
  label,
  value,
  onChange,
  options,
  emptyOption,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  suggested?: string;
  emptyOption?: string;
  placeholder?: string;
}) {
  const names = [...new Set(options.filter(Boolean))];
  if (emptyOption) names.push(emptyOption);
  return (
    <SearchableSelectBase
      label={label}
      value={value || ""}
      placeholder={placeholder}
      options={names.map((name) => ({ id: name, name }))}
      onChange={(option) => onChange(option.name === emptyOption ? "" : option.name)}
    />
  );
}

function FileUploadModal({
  onClose,
  onUpload,
}: {
  onClose: () => void;
  onUpload: (count: number) => void;
}) {
  const [count, setCount] = useState(0);
  return (
    <div className="modal-backdrop">
      <section className="modal" role="dialog" aria-modal="true" aria-label="Carregar ficheiros">
        <h2>Carregar ficheiros</h2>
        <input type="file" multiple onChange={(event) => setCount(event.target.files?.length ?? 0)} />
        <div className="modal__actions">
          <Button variant="secondary" onClick={onClose}>Cancelar</Button>
          <Button disabled={count === 0} onClick={() => onUpload(count)}>Adicionar ficheiros</Button>
        </div>
      </section>
    </div>
  );
}

export default function WorkDetails({ order: initialOrder, onBack }: WorkDetailsProps) {
  const [order, setOrder] = useState(initialOrder);
  const [, setToast] = useState("");

  return (
    <OrderDetail
      role="Admin"
      order={order}
      onBack={onBack}
      onUpdate={(changes) => setOrder((current) => ({ ...current, ...changes }))}
      showToast={setToast}
    />
  );
}

function OrderDetail({
  role,
  order,
  onBack,
  onUpdate,
  showToast,
}: {
  role: "Admin" | "Colaborador" | "Cliente";
  order: Order;
  onBack: () => void;
  onUpdate: (changes: Partial<Order>) => void;
  showToast: (message: string) => void;
}) {
  const [tab, setTab] = useState("Resumo");
  const [standbyOpen, setStandbyOpen] = useState(false);
  const [justification, setJustification] = useState("");
  const [note, setNote] = useState("");
  const [shared, setShared] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [stageNote, setStageNote] = useState("");
  const [nextChoice, setNextChoice] = useState<string | null>(null);
  const baseSubWorks = subWorksForOrder(order);
  const [detailRecord, setDetailRecord] = useState<Record<string, unknown> | null>(null);
  const [teethRecords, setTeethRecords] = useState<Array<{ toothId?: string | number; name: string }>>([]);
  const [fetchedSubWorks, setFetchedSubWorks] = useState<ExtendedSubWork[] | null>(null);
  const [selectedSubWorkId, setSelectedSubWorkId] = useState(baseSubWorks[0]?.id ?? "");
  const subWorks = fetchedSubWorks ?? baseSubWorks;
  const activeWork = subWorks.find((work) => work.id === selectedSubWorkId) ?? subWorks[0];
  const [assigneeChoice, setAssigneeChoice] = useState(activeWork.assignee === "Não atribuído" ? "" : activeWork.assignee);
  const displayedOrder: Order = detailRecord
    ? {
        ...order,
        patient: String(pick(detailRecord, ["patientExternalId", "patientId"], order.patient)),
        appointment: formatApiDate(pick(detailRecord, ["nextAppointmentDate"], order.appointment)),
        created: formatApiDate(pick(detailRecord, ["creationDateTime"], order.created)),
      }
    : order;

  useEffect(() => {
    const controller = new AbortController();
    const workOrderId = order.workOrderId ?? order.id.match(/(\d+)$/)?.[1];
    if (workOrderId === undefined) return;

    async function loadSummaryData() {
      try {
        const [detailResponse, worksResponse, teethResponse, workTypesResponse, materialsResponse, colorsResponse] = await Promise.all([
          fetch(`/backoffice/api/work-orders/${workOrderId}/`, { signal: controller.signal }),
          fetch("/backoffice/api/works/", { signal: controller.signal }),
          fetch("/backoffice/api/teeth/", { signal: controller.signal }),
          fetch("/backoffice/api/work-types/", { signal: controller.signal }),
          fetch("/backoffice/api/materials/", { signal: controller.signal }),
          fetch("/backoffice/api/colors/", { signal: controller.signal }),
        ]);
        if (!detailResponse.ok || !worksResponse.ok || !teethResponse.ok) return;

        const [detailData, worksData, teethData, workTypesData, materialsData, colorsData] = await Promise.all([
          detailResponse.json(),
          worksResponse.json(),
          teethResponse.json(),
          workTypesResponse.ok ? workTypesResponse.json() : [],
          materialsResponse.ok ? materialsResponse.json() : [],
          colorsResponse.ok ? colorsResponse.json() : [],
        ]);
        if (isRecord(detailData)) setDetailRecord(detailData);

        const teethArray = Array.isArray(teethData) ? teethData : [];
        const parsedTeeth = teethArray.flatMap((item, index) => {
          if (!isRecord(item) || typeof item.name !== "string") return [];
          const toothId = pick(item, ["toothId", "tooth_id", "id"]);
          return [{ toothId: (typeof toothId === "number" || typeof toothId === "string") ? toothId : index + 1, name: item.name }];
        });
        setTeethRecords(parsedTeeth);

        const worksArray = Array.isArray(worksData)
          ? worksData
          : isRecord(worksData) && Array.isArray(worksData.results)
            ? worksData.results
            : isRecord(worksData) && Array.isArray(worksData.data)
              ? worksData.data
              : isRecord(worksData) && Array.isArray(worksData.works)
                ? worksData.works
                : [];
        const matchingWorks = worksArray.filter((item) => {
          if (!isRecord(item)) return false;
          return String(pick(item, ["workOrderId", "work_order_id"])) === String(workOrderId);
        });
        if (matchingWorks.length === 0) return;

        setFetchedSubWorks(matchingWorks.map((item, index) => {
          const base = baseSubWorks[index] ?? baseSubWorks[0];
          const fallbackRawTeeth = pick(item, ["toothIds", "tooth_ids", "teeth"], []);
          const teethValues = Array.isArray(fallbackRawTeeth) ? fallbackRawTeeth : [];
          const teeth = teethValues
            .map((tooth) => {
                const toothRecord = isRecord(tooth) ? tooth : null;
                const toothValue = toothRecord
                  ? pick(toothRecord, ["toothId", "tooth_id", "id", "name"])
                  : tooth;
                const record = parsedTeeth.find((candidate) =>
                  String(candidate.toothId) === String(toothValue)
                  || candidate.name === String(toothValue),
                );
                const name = isRecord(tooth) ? pick(tooth, ["name"]) : undefined;
                const resolvedName = typeof name === "string" ? name : record?.name;
                const numericName = resolvedName && /^\d+$/.test(resolvedName) ? Number(resolvedName) : undefined;
                const numericValue = typeof toothValue === "number" ? toothValue : Number(toothValue);
                return numericName ?? (Number.isFinite(numericValue) ? numericValue : undefined);
              }).filter((tooth): tooth is number => typeof tooth === "number" && Number.isFinite(tooth));
          const rawStatus = normalizeWorkStatus(pick(item, ["status"]));
          const workTypeId = pick(item, ["workTypeId", "work_type_id"]);
          const materialId = pick(item, ["materialId", "material_id"]);
          const colorId = pick(item, ["colorId", "color_id"]);
          return {
            ...base,
            id: base?.id ?? `${order.id}-${String.fromCharCode(65 + index)}`,
            teeth,
            nature: typeof pick(item, ["nature"]) === "string"
              ? (String(pick(item, ["nature"])).toLowerCase().startsWith("f") ? "Físico" : "Digital")
              : order.nature,
            type: catalogName(workTypesData, ["workTypeId", "work_type_id", "id"], ["name"], workTypeId) ?? base.type,
            material: catalogName(materialsData, ["materialId", "material_id", "id"], ["name"], materialId) ?? base.material,
            color: catalogName(colorsData, ["colorId", "color_id", "id"], ["name"], colorId) ?? base.color,
            status: rawStatus ?? base.status,
            stage: typeof pick(item, ["stage"]) === "string" ? String(pick(item, ["stage"])) : base.stage,
          };
        }));
        setSelectedSubWorkId((current) => matchingWorks.length && !matchingWorks.some((_item, index) => {
          const base = baseSubWorks[index] ?? baseSubWorks[0];
          return base.id === current;
        }) ? (baseSubWorks[0]?.id ?? `${order.id}-A`) : current);
      } catch (error) {
        if (!controller.signal.aborted) console.error("WorkDetails summary load failed:", error);
      }
    }

    void loadSummaryData();
    return () => controller.abort();
  }, [order.id, order.workOrderId]);
  const client = role === "Cliente";
  const done = doneStages(activeWork);
  const finished = activeWork.status === "Concluído";
  const current = finished || activeWork.status === "Por aprovar" ? "" : activeWork.stage;
  const typeSequence = stagesForOrderType(activeWork.type);
  const pending = stageNames.filter((name) => !done.includes(name) && name !== current);
  const currentTypeIndex = typeSequence.indexOf(current);
  const suggestedStage = (currentTypeIndex >= 0 ? typeSequence.slice(currentTypeIndex + 1) : typeSequence).find((name) => pending.includes(name)) ?? "";
  const nextStage = nextChoice !== null && (nextChoice === "" || pending.includes(nextChoice)) ? nextChoice : suggestedStage;
  const nextStageOptions = [...new Set([suggestedStage, ...pending].filter(Boolean))];
  const displayedStages = [...new Set([...typeSequence, ...(current && !typeSequence.includes(current) ? [current] : [])])];
  const updateActiveWork = (changes: Partial<ExtendedSubWork>) => {
    const updatedSubWorks = subWorks.map((work) => work.id === activeWork.id ? { ...work, ...changes } : work);
    const aggregateStatus: OrderStatus = updatedSubWorks.every((work) => work.status === "Concluído")
      ? "Concluído"
      : updatedSubWorks.some((work) => work.status === "Em produção")
        ? "Em produção"
        : updatedSubWorks.some((work) => work.status === "Em espera")
          ? "Em espera"
          : "Por aprovar";
    const currentWork = updatedSubWorks.find((work) => work.status !== "Concluído") ?? updatedSubWorks[0];
    onUpdate({ subWorks: updatedSubWorks, type: updatedSubWorks.map((work) => work.type).join(" · "), status: aggregateStatus, stage: currentWork.stage, assignee: currentWork.assignee });
  };
  const datesFor = (name: string): StageDates => activeWork.stageDates?.[name] ?? {};
  const withDates = (name: string, changes: StageDates) => ({ ...activeWork.stageDates, [name]: { ...datesFor(name), ...changes } });
  const completeStage = () => {
    const finishedList = [...done, current];
    const closedDates = withDates(current, { start: datesFor(current).start ?? TODAY, end: TODAY });
    if (nextStage) {
      updateActiveWork({ done: finishedList, stage: nextStage, status: "Em produção", assignee: assigneeChoice || activeWork.assignee, stageDates: { ...closedDates, [nextStage]: { ...closedDates[nextStage], start: TODAY } } });
      showToast(`${current} concluída. ${nextStage} encaminhada para ${assigneeChoice || activeWork.assignee}.`);
    } else {
      updateActiveWork({ done: finishedList, stage: "Finalizado", status: "Concluído", stageDates: closedDates });
      showToast(`${activeWork.type} concluído.`);
    }
    setStageNote("");
    setNextChoice(null);
  };

  return (
    <>
      <button className="back-link" onClick={onBack}>← Voltar aos trabalhos</button>
      <section className="detail-hero">
        <div>
          <div className="detail-hero__meta"><StatusBadge status={displayedOrder.status} simple={client} /><span>{displayedOrder.nature}</span><span>Criado em {displayedOrder.created}</span></div>
          <h1>{displayedOrder.id} · {displayedOrder.patient}</h1>
          <p>{displayedOrder.client} · {displayedOrder.dentist}</p>
        </div>
        <div className={`appointment-box appointment-box--${displayedOrder.urgency}`}>
          <span>Próxima consulta</span><strong>{displayedOrder.appointment}</strong>
          <small>{displayedOrder.urgency === "overdue" ? "Necessário reagendar" : displayedOrder.urgency === "soon" ? "3 dias restantes" : "Tempo disponível"}</small>
        </div>
      </section>

      {!client && order.status === "Por aprovar" && (
        <section className="acceptance-banner">
          <div><strong>Este trabalho aguarda avaliação</strong><p>Confirme os dados e a data da próxima consulta antes de aceitar.</p></div>
          <Button onClick={() => { onUpdate(acceptanceChanges(order)); showToast("Trabalho aceite. Tempo até à consulta em acompanhamento."); }}>Aceitar trabalho</Button>
        </section>
      )}

      <div className="tabs">
        {["Resumo", "Produção", "Notas e ficheiros", "Comunicação"].map((item) => (
          <button key={item} className={tab === item ? "is-active" : ""} onClick={() => setTab(item)}>{item}</button>
        ))}
      </div>

      <section className="subwork-switcher" aria-label="Trabalhos incluídos">
        <div className="subwork-switcher__heading"><span className="eyebrow">TRABALHOS INCLUÍDOS</span><strong>{subWorks.length}</strong></div>
        <div>
          {subWorks.map((work, index) => (
            <button key={work.id} className={activeWork.id === work.id ? "is-active" : ""} onClick={() => { setSelectedSubWorkId(work.id); setAssigneeChoice(work.assignee === "Não atribuído" ? "" : work.assignee); setNextChoice(null); }}>
              <span>{String.fromCharCode(65 + index)}</span>
              <span><strong>{work.type}</strong><small>Dentes {work.teeth.join(", ") || "—"}{client ? "" : ` · ${work.stage}`}</small></span>
              <StatusBadge status={work.status} simple={client} />
            </button>
          ))}
        </div>
      </section>

      {tab === "Resumo" && (
        <div className="detail-grid">
          <section className="panel info-card">
            <div className="section-title"><span className="eyebrow">ESPECIFICAÇÕES</span><h2>Dados do trabalho</h2></div>
            <dl className="data-grid">
              <div><dt>Tipo de trabalho</dt><dd>{activeWork.type}</dd></div><div><dt>Natureza</dt><dd>{activeWork.nature ?? displayedOrder.nature}</dd></div>
              <div><dt>Material</dt><dd>{activeWork.material}</dd></div><div><dt>Cor</dt><dd>{activeWork.color}</dd></div>
              <div><dt>Próxima consulta</dt><dd>{displayedOrder.appointment}</dd></div><div><dt>Dentes</dt><dd>{activeWork.teeth.join(", ")}</dd></div>
            </dl>
            { (activeWork.nature ?? displayedOrder.nature) === "Digital" ? (
              <div className="file-preview"><span className="file-preview__visual">STL</span><span><strong>scan_superior_maria.stl</strong><small>24,8 MB · Carregado em 02 ago</small></span><Button variant="ghost">Pré-visualizar</Button></div>
            ) : (
              <div className="physical-materials-detail">
                <div><span className="eyebrow">MATERIAIS ENVIADOS</span><strong>{activeWork.physicalMaterials?.length ?? 0}</strong></div>
                {activeWork.physicalMaterials?.length ? activeWork.physicalMaterials.map((item, index) => (
                  <article key={item.id}><span>{index + 1}</span><p><strong>{item.description}</strong><small>Enviado em {new Date(`${item.shippingDate}T12:00`).toLocaleDateString("pt-PT")}</small>{item.additionalInformation && <em>{item.additionalInformation}</em>}</p></article>
                )) : <p className="physical-materials-detail__empty">O cliente não registou materiais físicos para este trabalho.</p>}
              </div>
            )}
          </section>
          <section className="panel odontogram-card">
            <div className="section-title"><span className="eyebrow">ODONTOGRAMA</span><h2>Dentes selecionados</h2></div>
            <Odontogram selected={activeWork.teeth} onToggle={() => undefined} teeth={teethRecords.length ? teethRecords : [18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28,48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38].map((tooth, index) => ({ toothId: index + 1, name: String(tooth) }))} readonly />
          </section>
          <section className="panel timeline-card">
            <div className="section-title"><span className="eyebrow">HISTÓRICO</span><h2>Linha temporal</h2></div>
            <div className="mini-timeline">
              <p><i /><span><strong>Trabalho criado</strong><small>02 ago · 09:12 · Clínica Exemplo</small></span></p>
              <p><i /><span><strong>Aceite pelo laboratório</strong><small>02 ago · 10:04{client ? "" : " · Marta Silva"}</small></span></p>
              <p><i className="active" /><span><strong>Produção iniciada</strong><small>05 ago · 09:14</small></span></p>
            </div>
          </section>
        </div>
      )}

      {tab === "Produção" && client && (
        <section className="panel production-panel">
          <div className="panel__heading"><div><span className="eyebrow">ESTADO</span><h2>Estado do trabalho</h2></div><StatusBadge status={activeWork.status} simple /></div>
          <p>{finished ? "Este trabalho está concluído." : "Este trabalho está em curso. Será notificado quando estiver concluído."}</p>
        </section>
      )}

      {tab === "Produção" && !client && (
        <div className="production-layout">
          <section className="panel production-panel">
            <div className="panel__heading"><div><span className="eyebrow">PERCURSO</span><h2>Etapas de produção</h2></div><span className="progress-label">{done.length} de {displayedStages.length} concluídas</span></div>
            <div className="stage-list">
              {displayedStages.map((name, index) => {
                const state = done.includes(name) ? "done" : name === current ? "active" : "next";
                const queued = state === "next" && !finished && name === nextStage;
                const dates = datesFor(name);
                const createdIso = createdToIso(order.created);
                const start = dates.start ?? (state === "done" ? addDays(createdIso, index) : state === "active" ? TODAY : undefined);
                const end = dates.end ?? (state === "done" ? addDays(createdIso, index + 1) : undefined);
                const dateLabel = state === "done" ? `${start ? formatDay(start) : ""}${end && end !== start ? ` → ${formatDay(end)}` : ""}` : state === "active" && start ? `Desde ${formatDay(start)}` : "";
                return (
                  <div className={`stage stage--${state}${queued ? " stage--queued" : ""}`} key={name}>
                    <span className="stage__index">{state === "done" ? "✓" : index + 1}</span>
                    <span><strong>{name}</strong><small>{state === "done" ? "Concluída" : state === "active" ? `${activeWork.assignee} · Em curso` : queued ? "Seguinte a iniciar" : "Pendente"}{dateLabel && ` · ${dateLabel}`}</small></span>
                    <span className="stage__aside">
                      {state !== "done" && !finished && (client ? dates.planned && <span className="stage__planned">Prevista {formatDay(dates.planned)}</span> : <label className="stage__planned">Prevista<input type="date" value={dates.planned ?? ""} onChange={(event) => updateActiveWork({ stageDates: withDates(name, { planned: event.target.value || undefined }) })} /></label>)}
                      {state === "active" && <span className="status status--em-produção">Em curso</span>}
                      {state === "next" && !client && !finished && !current && activeWork.status !== "Por aprovar" && <button className="stage__action" onClick={() => updateActiveWork({ stage: name, status: "Em produção", stageDates: withDates(name, { start: TODAY }) })}>Iniciar</button>}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
          {!client && (
            <aside className="panel stage-actions">
              <span className="eyebrow">ETAPA ATUAL</span><h2>{finished ? "Finalizado" : current || "Sem etapa em curso"}</h2>
              {current ? (
                <>
                  <p>Registe o progresso antes de concluir ou encaminhar esta etapa.</p>
                  <label className="field"><span className="field__label">Nota de produção</span><textarea className="input" value={stageNote} onChange={(event) => setStageNote(event.target.value)} placeholder="Adicionar observações…" /></label>
                  <SearchableSelect label="Próxima etapa" value={nextStage} onChange={setNextChoice} options={nextStageOptions} suggested={suggestedStage} emptyOption="Nenhuma — finalizar trabalho" placeholder="Pesquisar no catálogo de etapas…" />
                  <SearchableSelect label="Encaminhar para" value={assigneeChoice} onChange={setAssigneeChoice} options={laboratoryUsers.map((user) => user.name)} placeholder="Pesquisar utilizador…" />
                  <Button onClick={completeStage}>{nextStage ? "Concluir e avançar" : "Concluir e finalizar trabalho"}</Button>
                  <Button variant="ghost" onClick={() => setStandbyOpen(true)}>Colocar em espera</Button>
                </>
              ) : <p>{finished ? "Todas as etapas deste trabalho foram concluídas." : activeWork.status === "Por aprovar" ? "Aceite o pedido para iniciar a produção." : "Escolha a etapa a iniciar na lista."}</p>}
            </aside>
          )}
        </div>
      )}

      {tab === "Notas e ficheiros" && (
        <div className="detail-grid">
          <section className="panel notes-panel">
            <div className="panel__heading"><div><span className="eyebrow">REGISTO</span><h2>Notas</h2></div></div>
            {!client && <div className="composer"><textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Escrever uma nota sobre este trabalho…" /><div><label className="visibility-toggle"><input type="checkbox" checked={shared} onChange={(event) => setShared(event.target.checked)} /><span>Partilhar com o cliente</span></label><Button onClick={() => { if (note) { setNote(""); showToast(shared ? "Nota publicada para o cliente." : "Nota interna adicionada."); } }}>Adicionar nota</Button></div></div>}
            <div className="note"><div><span className="avatar avatar--small">RC</span><p><strong>Rui Costa</strong><small>Hoje · 10:28</small></p><span className="visibility visibility--internal">Interno</span></div><p>A adaptação está confirmada. Avançar com polimento fino na zona cervical.</p></div>
            <div className="note"><div><span className="avatar avatar--small">MS</span><p><strong>Marta Silva</strong><small>05 ago · 14:12</small></p><span className="visibility">Cliente</span></div><p>O trabalho está em produção e será acompanhado em função da próxima consulta.</p></div>
          </section>
          <section className="panel files-panel">
            <div className="panel__heading"><div><span className="eyebrow">ANEXOS</span><h2>Ficheiros</h2></div>{!client && <Button variant="secondary" onClick={() => setUploadOpen(true)}>Carregar</Button>}</div>
            {["scan_superior_maria.stl", "fotografia_frontal.jpg", "prescricao_clinica.pdf"].map((file, index) => (
              <div className="file-row" key={file}><span>{index === 0 ? "3D" : index === 1 ? "IMG" : "PDF"}</span><p><strong>{file}</strong><small>{index === 0 ? "24,8 MB" : "2,4 MB"} · {index === 1 ? "Interno" : "Partilhado"}</small></p><button>↓</button></div>
            ))}
          </section>
        </div>
      )}

      {tab === "Comunicação" && (
        <section className="panel messages">
          <div className="panel__heading"><div><span className="eyebrow">CONVERSA</span><h2>Clínica Exemplo</h2></div><span className="status status--em-produção">Associado a {order.id}</span></div>
          <div className="message-history">
            <div className="message message--received"><small>Clínica Exemplo · Ontem, 16:20</small><p>Bom dia. Conseguem confirmar se estará pronto antes da próxima consulta?</p></div>
            <div className="message message--sent"><small>Marta Silva · Hoje, 09:05</small><p>Bom dia. Sim, o tempo disponível até à consulta é suficiente.</p></div>
          </div>
          <div className="message-composer"><button>＋</button><input placeholder="Escrever mensagem…" /><Button onClick={() => showToast("Mensagem adicionada à conversa.")}>Enviar</Button></div>
        </section>
      )}

      {standbyOpen && (
        <div className="modal-backdrop">
          <section className="modal">
            <span className="eyebrow">ALTERAR ESTADO</span><h2>Colocar trabalho em espera</h2>
            <p>Indique o motivo. Esta justificação ficará no histórico de produção.</p>
            <label className="field"><span className="field__label">Justificação obrigatória</span><textarea className="input" value={justification} onChange={(event) => setJustification(event.target.value)} placeholder="Ex.: Aguardar confirmação da cor pelo cliente" /></label>
            <div className="modal__actions"><Button variant="secondary" onClick={() => setStandbyOpen(false)}>Cancelar</Button><Button disabled={!justification.trim()} onClick={() => { updateActiveWork({ status: "Em espera" }); setStandbyOpen(false); showToast(`${activeWork.type} colocado em espera.`); }}>Confirmar espera</Button></div>
          </section>
        </div>
      )}
      {uploadOpen && (
        <FileUploadModal onClose={() => setUploadOpen(false)} onUpload={(count) => { setUploadOpen(false); showToast(`${count} ${count === 1 ? "ficheiro adicionado" : "ficheiros adicionados"} ao trabalho.`); }} />
      )}
    </>
  );
}
