import { useState } from "react";
import { Button, SelectField, SearchableSelect, StatusBadge, Odontogram } from "../backoffice/componentes";
import { type Role, type OrderStatus, type StageDates, type SubWork, type Order, stageNames, laboratoryUsers, stagesForOrderType, doneStages, subWorksForOrder, TODAY, formatDay, addDays, createdToIso, acceptanceChanges } from "../backoffice/dados";

export default function OrderDetail({
  role,
  order,
  onBack,
  onUpdate,
  showToast,
}: {
  role: Role;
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
  const initialSubWorks = subWorksForOrder(order);
  const [selectedSubWorkId, setSelectedSubWorkId] = useState(initialSubWorks[0].id);
  const subWorks = subWorksForOrder(order);
  const activeWork = subWorks.find((work) => work.id === selectedSubWorkId) ?? subWorks[0];
  const [assigneeChoice, setAssigneeChoice] = useState(activeWork.assignee === "Não atribuído" ? "" : activeWork.assignee);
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
  const updateActiveWork = (changes: Partial<SubWork>) => {
    const updatedSubWorks = subWorks.map((work) => work.id === activeWork.id ? { ...work, ...changes } : work);
    const aggregateStatus: OrderStatus = updatedSubWorks.every((work) => work.status === "Concluído")
      ? "Concluído"
      : updatedSubWorks.some((work) => work.status === "Em produção")
        ? "Em produção"
        : updatedSubWorks.some((work) => work.status === "Em espera")
          ? "Em espera"
          : "Por aprovar";
    const currentWork = updatedSubWorks.find((work) => work.status !== "Concluído") ?? updatedSubWorks[0];
    onUpdate({
      subWorks: updatedSubWorks,
      type: updatedSubWorks.map((work) => work.type).join(" · "),
      status: aggregateStatus,
      stage: currentWork.stage,
      assignee: currentWork.assignee,
    });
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
          <div className="detail-hero__meta"><StatusBadge status={order.status} simple={client} /><span>{order.nature}</span><span>Criado em {order.created}</span></div>
          <h1>{order.id} · {order.patient}</h1>
          <p>{order.client} · {order.dentist}</p>
        </div>
        <div className={`appointment-box appointment-box--${order.urgency}`}>
          <span>Próxima consulta</span>
          <strong>{order.appointment}</strong>
          <small>{order.urgency === "overdue" ? "Necessário reagendar" : order.urgency === "soon" ? "3 dias restantes" : "Tempo disponível"}</small>
        </div>
      </section>

      {!client && order.status === "Por aprovar" && (
        <section className="acceptance-banner">
          <div><strong>Este trabalho aguarda avaliação</strong><p>Confirme os dados e a data da próxima consulta antes de aceitar.</p></div>
          <Button
            onClick={() => {
              onUpdate(acceptanceChanges(order));
              showToast("Trabalho aceite. Tempo até à consulta em acompanhamento.");
            }}
          >
            Aceitar trabalho
          </Button>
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
            <button
              key={work.id}
              className={activeWork.id === work.id ? "is-active" : ""}
              onClick={() => {
                setSelectedSubWorkId(work.id);
                setAssigneeChoice(work.assignee === "Não atribuído" ? "" : work.assignee);
                setNextChoice(null);
              }}
            >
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
              <div><dt>Tipo de trabalho</dt><dd>{activeWork.type}</dd></div>
              <div><dt>Natureza</dt><dd>{order.nature}</dd></div>
              <div><dt>Material</dt><dd>{activeWork.material}</dd></div>
              <div><dt>Cor</dt><dd>{activeWork.color}</dd></div>
              <div><dt>Próxima consulta</dt><dd>{order.appointment}</dd></div>
              <div><dt>Dentes</dt><dd>{activeWork.teeth.join(", ")}</dd></div>
            </dl>
            {order.nature === "Digital" ? (
              <div className="file-preview"><span className="file-preview__visual">STL</span><span><strong>scan_superior_maria.stl</strong><small>24,8 MB · Carregado em 02 ago</small></span><Button variant="ghost">Pré-visualizar</Button></div>
            ) : (
              <div className="physical-materials-detail">
                <div><span className="eyebrow">MATERIAIS ENVIADOS</span><strong>{activeWork.physicalMaterials?.length ?? 0}</strong></div>
                {activeWork.physicalMaterials?.length ? activeWork.physicalMaterials.map((item, index) => (
                  <article key={item.id}>
                    <span>{index + 1}</span>
                    <p><strong>{item.description}</strong><small>Enviado em {new Date(`${item.shippingDate}T12:00`).toLocaleDateString("pt-PT")}</small>{item.additionalInformation && <em>{item.additionalInformation}</em>}</p>
                  </article>
                )) : <p className="physical-materials-detail__empty">O cliente não registou materiais físicos para este trabalho.</p>}
              </div>
            )}
          </section>
          <section className="panel odontogram-card">
            <div className="section-title"><span className="eyebrow">ODONTOGRAMA</span><h2>Dentes selecionados</h2></div>
            <Odontogram selected={activeWork.teeth} onToggle={() => undefined} readonly />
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
                const dateLabel = state === "done"
                  ? `${start ? formatDay(start) : ""}${end && end !== start ? ` → ${formatDay(end)}` : ""}`
                  : state === "active" && start ? `Desde ${formatDay(start)}` : "";
                return (
                  <div className={`stage stage--${state}${queued ? " stage--queued" : ""}`} key={name}>
                    <span className="stage__index">{state === "done" ? "✓" : index + 1}</span>
                    <span><strong>{name}</strong><small>{state === "done" ? "Concluída" : state === "active" ? `${activeWork.assignee} · Em curso` : queued ? "Seguinte a iniciar" : "Pendente"}{dateLabel && ` · ${dateLabel}`}</small></span>
                    <span className="stage__aside">
                      {state !== "done" && !finished && (client
                        ? dates.planned && <span className="stage__planned">Prevista {formatDay(dates.planned)}</span>
                        : <label className="stage__planned">Prevista<input type="date" value={dates.planned ?? ""} onChange={(event) => updateActiveWork({ stageDates: withDates(name, { planned: event.target.value || undefined }) })} /></label>)}
                      {state === "active" && <span className="status status--em-produção">Em curso</span>}
                      {state === "next" && !client && !finished && !current && activeWork.status !== "Por aprovar" && (
                        <button className="stage__action" onClick={() => updateActiveWork({ stage: name, status: "Em produção", stageDates: withDates(name, { start: TODAY }) })}>Iniciar</button>
                      )}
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
                  <SearchableSelect
                    label="Próxima etapa"
                    value={nextStage}
                    onChange={setNextChoice}
                    options={nextStageOptions}
                    suggested={suggestedStage}
                    emptyOption="Nenhuma — finalizar trabalho"
                    placeholder="Pesquisar no catálogo de etapas…"
                  />
                  <SearchableSelect
                    label="Encaminhar para"
                    value={assigneeChoice}
                    onChange={setAssigneeChoice}
                    options={laboratoryUsers}
                    placeholder="Pesquisar utilizador…"
                  />
                  <Button onClick={completeStage}>{nextStage ? "Concluir e avançar" : "Concluir e finalizar trabalho"}</Button>
                  <Button variant="ghost" onClick={() => setStandbyOpen(true)}>Colocar em espera</Button>
                </>
              ) : (
                <p>{finished ? "Todas as etapas deste trabalho foram concluídas." : activeWork.status === "Por aprovar" ? "Aceite o pedido para iniciar a produção." : "Escolha a etapa a iniciar na lista."}</p>
              )}
            </aside>
          )}
        </div>
      )}

      {tab === "Notas e ficheiros" && (
        <div className="detail-grid">
          <section className="panel notes-panel">
            <div className="panel__heading"><div><span className="eyebrow">REGISTO</span><h2>Notas</h2></div></div>
            {!client && (
              <div className="composer">
                <textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Escrever uma nota sobre este trabalho…" />
                <div><label className="visibility-toggle"><input type="checkbox" checked={shared} onChange={(event) => setShared(event.target.checked)} /><span>Partilhar com o cliente</span></label><Button onClick={() => { if (note) { setNote(""); showToast(shared ? "Nota publicada para o cliente." : "Nota interna adicionada."); } }}>Adicionar nota</Button></div>
              </div>
            )}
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
        <FileUploadModal
          onClose={() => setUploadOpen(false)}
          onUpload={(count) => {
            setUploadOpen(false);
            showToast(`${count} ${count === 1 ? "ficheiro adicionado" : "ficheiros adicionados"} ao trabalho.`);
          }}
        />
      )}
    </>
  );
}

export function FileUploadModal({
  title = "Carregar ficheiros",
  onClose,
  onUpload,
}: {
  title?: string;
  onClose: () => void;
  onUpload: (count: number, files: string[]) => void;
}) {
  const [files, setFiles] = useState<string[]>([]);
  const [visibility, setVisibility] = useState("Interno");
  const [category, setCategory] = useState("Ficheiro de produção");
  const addFiles = (list: FileList | null) => {
    if (!list) return;
    setFiles((current) => [...new Set([...current, ...Array.from(list).map((file) => file.name)])]);
  };
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal modal--wide" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal__header">
          <div><span className="eyebrow">DOCUMENTAÇÃO</span><h2>{title}</h2></div>
          <button className="modal__close" onClick={onClose} aria-label="Fechar">×</button>
        </div>
        <p>Adicione STL, fotografias ou documentos. Os ficheiros permanecem apenas nesta simulação.</p>
        <label
          className="file-drop"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault();
            addFiles(event.dataTransfer.files);
          }}
        >
          <input type="file" multiple accept=".stl,.jpg,.jpeg,.png,.pdf,.zip" onChange={(event) => addFiles(event.target.files)} />
          <span className="file-drop__icon">＋</span>
          <strong>Arraste os ficheiros para aqui</strong>
          <small>ou clique para procurar · STL, JPG, PNG, PDF ou ZIP · máximo 100 MB</small>
        </label>
        {files.length > 0 && (
          <div className="upload-list">
            {files.map((file) => (
              <div key={file}><span className="upload-list__type">{file.split(".").pop()?.toUpperCase()}</span><p><strong>{file}</strong><small>Pronto para adicionar</small></p><button onClick={() => setFiles((current) => current.filter((item) => item !== file))} aria-label={`Remover ${file}`}>×</button></div>
            ))}
          </div>
        )}
        <div className="field-grid">
          <SelectField label="Categoria" value={category} onChange={setCategory} options={["Ficheiro de produção", "Fotografia clínica", "Prescrição", "Outro documento"]} />
          <SelectField label="Visibilidade" value={visibility} onChange={setVisibility} options={["Interno", "Partilhado com o cliente"]} />
        </div>
        <div className="modal__notice"><strong>{visibility === "Interno" ? "Visível apenas no laboratório" : "Visível para o cliente"}</strong><span>{visibility === "Interno" ? "Este conteúdo não será apresentado na área do cliente." : "O cliente poderá consultar e descarregar este conteúdo."}</span></div>
        <div className="modal__actions"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button disabled={files.length === 0} onClick={() => onUpload(files.length, files)}>Adicionar {files.length || ""} ficheiro{files.length === 1 ? "" : "s"}</Button></div>
      </section>
    </div>
  );
}
