"use client";

import { useState } from "react";
import Link from "next/link";
import { fileCategories, laboratoryUsers } from "@/lib/trabalhos/catalog";
import { can, canEditNote, canEditOrder, canSeeOrder } from "@/lib/trabalhos/permissions";
import { formatAppointment, formatDate, formatDateTime, stageNames, stagesForType, urgencyOf } from "@/lib/trabalhos/seed";
import { useSession } from "@/lib/trabalhos/session";
import {
  acceptOrder,
  addFiles,
  addNote,
  assumeStage,
  completeStage,
  deleteNote,
  editNote,
  resumeWork,
  setPlannedDate,
  useTrabalhos,
} from "@/lib/trabalhos/store";
import { useNow } from "@/lib/trabalhos/clock";
import { Odontograma, Panel, StatusBadge, formatSize } from "./TrabalhoUi";

const UNASSIGNED = "Não atribuído";
const TABS = ["Resumo", "Produção", "Notas e ficheiros", "Histórico"];
const letter = (index) => String.fromCharCode(65 + index);

export default function TrabalhoDetalhe({ id }) {
  const data = useTrabalhos();
  const session = useSession();
  const now = useNow();
  const [tab, setTab] = useState("Resumo");
  const [selectedWork, setSelectedWork] = useState(null);
  const [toast, setToast] = useState("");

  if (!data || now === null) return <p className="td-loading" aria-busy="true">A carregar…</p>;

  const order = data.orders.find((item) => item.id === id);
  if (!order || !canSeeOrder(session, order)) {
    return (
      <div className="td-page">
        <div className="td-empty">
          <strong>Trabalho não encontrado</strong>
          <p>O trabalho {id} não existe ou não tem acesso a ele.</p>
          <Link className="td-button td-button--secondary" href="/trabalhos">Voltar aos trabalhos</Link>
        </div>
      </div>
    );
  }

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  };
  const run = (result, success) => {
    notify(result.ok ? success : result.error);
    return result.ok;
  };

  const isClient = session.role === "Cliente";
  const work = order.subWorks.find((item) => item.id === selectedWork) ?? order.subWorks[0];
  const urgency = urgencyOf(order, now);
  const tabs = TABS.filter((name) => name !== "Produção" || can(session.role, "production.view") || true);

  return (
    <div className="td-page">
      <Link className="td-back" href="/trabalhos">← Voltar aos trabalhos</Link>

      <section className="td-hero">
        <div>
          <div className="td-hero-meta">
            <StatusBadge status={order.status} simple={isClient} />
            <span>{order.nature}</span>
            <span>Criado em {formatDate(order.createdAt)}</span>
          </div>
          <h1>{order.id} · {order.patient}</h1>
          <p>{order.client} · {order.dentist}</p>
          {canEditOrder(session, order) && (
            <Link className="td-button td-button--light" href={`/trabalhos/${order.id}/editar`}>Editar trabalho</Link>
          )}
        </div>
        <div className="td-dates">
          <div className={`td-date-box td-date-box--${urgency}`}>
            <span>Próxima consulta</span>
            <strong>{formatAppointment(order.appointmentAt, new Date(now))}</strong>
            <small>{urgency === "overdue" ? "Necessário reagendar" : urgency === "soon" ? "Consulta próxima" : "Tempo disponível"}</small>
          </div>
          <div className="td-date-box td-date-box--deadline">
            <span>Data limite</span>
            <strong>{order.deadline ? formatDate(order.deadline) : "Por definir"}</strong>
            <small>{order.deadline ? "Prazo de execução" : "Definido na aceitação"}</small>
          </div>
        </div>
      </section>

      {can(session.role, "order.accept") && order.status === "Por aprovar" && (
        <AcceptBanner order={order} session={session} onResult={run} />
      )}

      <nav className="td-tabs" aria-label="Secções do trabalho">
        {tabs.map((name) => (
          <button key={name} className={tab === name ? "is-active" : ""} aria-current={tab === name} onClick={() => setTab(name)}>{name}</button>
        ))}
      </nav>

      {tab !== "Histórico" && tab !== "Notas e ficheiros" && (
        <section className="td-switcher" aria-label="Trabalhos incluídos">
          <div className="td-switcher-heading">
            <span className="td-eyebrow">TRABALHOS INCLUÍDOS</span>
            <strong>{order.subWorks.length}</strong>
          </div>
          <div>
            {order.subWorks.map((item, index) => (
              <button key={item.id} className={work.id === item.id ? "is-active" : ""} onClick={() => setSelectedWork(item.id)}>
                <span>{letter(index)}</span>
                <span>
                  <strong>{item.type}</strong>
                  <small>Dentes {item.teeth.join(", ") || "—"}{isClient ? "" : ` · ${item.status === "Concluído" ? "Finalizado" : item.stage}`}</small>
                </span>
                <StatusBadge status={item.status} simple={isClient} />
              </button>
            ))}
          </div>
        </section>
      )}

      {tab === "Resumo" && <Summary order={order} work={work} session={session} />}
      {tab === "Produção" && <Production order={order} work={work} session={session} onResult={run} />}
      {tab === "Notas e ficheiros" && <NotesAndFiles order={order} session={session} onResult={run} />}
      {tab === "Histórico" && <History order={order} session={session} />}

      {toast && <div className="td-toast" role="status">{toast}</div>}
    </div>
  );
}

function AcceptBanner({ order, session, onResult }) {
  const today = new Date().toISOString().slice(0, 10);
  const [deadline, setDeadline] = useState(() => {
    const day = new Date(new Date(order.appointmentAt).getTime() - 86400_000).toISOString().slice(0, 10);
    return day < today ? today : day;
  });
  return (
    <section className="td-accept">
      <div>
        <strong>Este trabalho aguarda aceitação</strong>
        <p>Confirme os dados e defina a data limite de execução para o aceitar.</p>
      </div>
      <label className="td-field td-field--inline">
        <span className="td-label">Data limite *</span>
        <input className="td-input" type="date" value={deadline} min={today} onChange={(event) => setDeadline(event.target.value)} />
      </label>
      <button className="td-button td-button--primary" onClick={() => onResult(acceptOrder(order.id, deadline, session), "Trabalho aceite.")}>
        Aceitar trabalho
      </button>
    </section>
  );
}

// ------------------------------------------------------------------ resumo

function Summary({ order, work, session }) {
  const isClient = session.role === "Cliente";
  const files = order.files.filter((file) => !isClient || file.visibility === "Cliente");
  const events = order.history.filter((event) => !isClient || event.public).slice(-3);
  return (
    <div className="td-detail-grid">
      <Panel className="td-card td-card--info">
        <div className="td-section-title">
          <span className="td-eyebrow">ESPECIFICAÇÕES</span>
          <h2>Dados do trabalho</h2>
        </div>
        <dl className="td-data">
          <div><dt>Tipo de trabalho</dt><dd>{work.type}</dd></div>
          <div><dt>Natureza</dt><dd>{order.nature}</dd></div>
          <div><dt>Material</dt><dd>{work.material}</dd></div>
          <div><dt>Cor</dt><dd>{work.color}</dd></div>
          <div><dt>Dentes</dt><dd>{work.teeth.join(", ") || "—"}</dd></div>
          <div><dt>Próxima consulta</dt><dd>{formatDateTime(order.appointmentAt)}</dd></div>
          <div><dt>Cliente</dt><dd>{order.client}</dd></div>
          <div><dt>Médico dentista</dt><dd>{order.dentist}</dd></div>
          <div><dt>Paciente</dt><dd>{order.patient}</dd></div>
          <div><dt>Sexo e idade</dt><dd>{order.patientSex}, {order.patientAge} anos</dd></div>
          <div><dt>Data limite</dt><dd>{order.deadline ? formatDate(order.deadline) : "Por definir"}</dd></div>
          {!isClient && <div><dt>Responsável</dt><dd>{work.assignee}</dd></div>}
        </dl>

        {order.nature === "Físico" && (
          <div className="td-physical">
            <div className="td-row-between">
              <span className="td-eyebrow">MATERIAIS ENVIADOS</span>
              <strong className="td-count">{work.physicalMaterials.length}</strong>
            </div>
            {work.physicalMaterials.length === 0 && <p className="td-hint">Não foram registados materiais físicos para este trabalho.</p>}
            {work.physicalMaterials.map((item, index) => (
              <article key={item.id}>
                <span>{index + 1}</span>
                <p>
                  <strong>{item.description}</strong>
                  <small>Enviado em {formatDate(item.shippingDate)}</small>
                  {item.additionalInformation && <em>{item.additionalInformation}</em>}
                </p>
              </article>
            ))}
          </div>
        )}

        <div className="td-files-mini">
          <span className="td-eyebrow">FICHEIROS E FOTOGRAFIAS</span>
          {files.length === 0 ? (
            <p className="td-hint">Sem ficheiros associados.</p>
          ) : (
            <ul>
              {files.map((file) => (
                <li key={file.id}>
                  <span>{file.name.split(".").pop()?.toUpperCase()}</span>
                  <p><strong>{file.name}</strong><small>{file.category} · {formatSize(file.size)}</small></p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Panel>

      <Panel className="td-card">
        <div className="td-section-title">
          <span className="td-eyebrow">ODONTOGRAMA</span>
          <h2>Dentes selecionados</h2>
        </div>
        <Odontograma selected={work.teeth} readonly />
      </Panel>

      <Panel className="td-card">
        <div className="td-section-title">
          <span className="td-eyebrow">HISTÓRICO</span>
          <h2>Últimos eventos</h2>
        </div>
        <ol className="td-timeline">
          {events.map((event) => (
            <li key={event.id}>
              <i />
              <span>
                <strong>{event.text}</strong>
                <small>{formatDateTime(event.at)}{isClient ? "" : ` · ${event.actor}`}</small>
              </span>
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------- produção

function Production({ order, work, session, onResult }) {
  const isClient = session.role === "Cliente";
  const sequence = work.sequence?.length ? work.sequence : stagesForType(work.type);
  const stages = [...new Set([...sequence, ...work.done])];
  const finished = work.status === "Concluído";
  const started = work.assignee !== UNASSIGNED && !finished && work.status !== "Por aprovar";
  const total = stages.length;
  const percent = finished ? 100 : Math.round((work.done.length / total) * 100);

  if (isClient) {
    return (
      <Panel className="td-card">
        <div className="td-row-between">
          <div>
            <span className="td-eyebrow">PROGRESSO</span>
            <h2>{work.type}</h2>
          </div>
          <StatusBadge status={work.status} simple />
        </div>
        <div className="td-progress" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso de ${work.type}`}>
          <i style={{ width: `${percent}%` }} />
        </div>
        <p className="td-hint">{percent}% concluído · {finished ? "Este trabalho está concluído." : "Será notificado quando estiver concluído."}</p>
      </Panel>
    );
  }

  const canWork = can(session.role, "stage.work");
  return (
    <div className="td-production">
      <Panel className="td-card">
        <div className="td-row-between">
          <div>
            <span className="td-eyebrow">PERCURSO</span>
            <h2>Etapas de produção</h2>
          </div>
          <span className="td-hint">{work.done.length} de {total} concluídas · {percent}%</span>
        </div>
        <div className="td-progress" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso">
          <i style={{ width: `${percent}%` }} />
        </div>
        <div className="td-stages">
          {stages.map((name, index) => {
            const done = work.done.includes(name);
            const active = !done && !finished && name === work.stage && work.status !== "Por aprovar";
            const dates = work.stageDates[name] ?? {};
            const state = done ? "done" : active ? "active" : "next";
            return (
              <div className={`td-stage td-stage--${state}`} key={name}>
                <span className="td-stage-index">{done ? "✓" : index + 1}</span>
                <span>
                  <strong>{name}</strong>
                  <small>
                    {done ? "Concluída" : active ? (started ? `${work.assignee} · ${work.status === "Em espera" ? "Em espera" : "Em curso"}` : "Disponível para assumir") : "Pendente"}
                    {dates.start ? ` · Início ${formatDateTime(dates.start)}` : ""}
                    {dates.end ? ` · Fim ${formatDateTime(dates.end)}` : ""}
                  </small>
                </span>
                {!done && !finished && canWork && (
                  <label className="td-planned">
                    Prevista
                    <input type="date" value={dates.planned ?? ""} onChange={(event) => onResult(setPlannedDate(order.id, work.id, name, event.target.value, session), "Data prevista atualizada.")} />
                  </label>
                )}
                {!done && !finished && !canWork && dates.planned && <span className="td-planned">Prevista {formatDate(dates.planned)}</span>}
              </div>
            );
          })}
        </div>
      </Panel>

      <aside className="td-panel td-actions">
        <StageActions order={order} work={work} session={session} onResult={onResult} />
      </aside>
    </div>
  );
}

function StageActions({ order, work, session, onResult }) {
  const [stageChoice, setStageChoice] = useState("");
  const [outcome, setOutcome] = useState("next");
  const [nextStage, setNextStage] = useState("");
  const [assignee, setAssignee] = useState("");
  const [justification, setJustification] = useState("");
  const [note, setNote] = useState("");

  const isAdmin = session.role === "Administrador";
  const mine = work.assignee === session.user || isAdmin;
  const sequence = work.sequence?.length ? work.sequence : stagesForType(work.type);
  const available = [...new Set([...sequence, ...stageNames])].filter((name) => !work.done.includes(name));

  if (work.status === "Por aprovar") return <><span className="td-eyebrow">ETAPA ATUAL</span><h2>Por aprovar</h2><p className="td-hint">Aceite o pedido para iniciar a produção.</p></>;
  if (work.status === "Concluído") return <><span className="td-eyebrow">ETAPA ATUAL</span><h2>Finalizado</h2><p className="td-hint">Todas as etapas deste trabalho foram concluídas.</p></>;

  if (work.status === "Em espera") {
    return (
      <>
        <span className="td-eyebrow">EM ESPERA</span>
        <h2>{work.stage}</h2>
        <p className="td-hint">Responsável: {work.assignee}. A justificação está no histórico.</p>
        {mine ? (
          <button className="td-button td-button--primary" onClick={() => onResult(resumeWork(order.id, work.id, session), "Trabalho retomado.")}>Retomar trabalho</button>
        ) : null}
      </>
    );
  }

  if (work.assignee === UNASSIGNED) {
    const chosen = stageChoice || work.stage;
    return (
      <>
        <span className="td-eyebrow">DISPONÍVEL</span>
        <h2>Assumir trabalho</h2>
        <p className="td-hint">Escolha a etapa que vai executar. Ficam registados o responsável e a data e hora de início.</p>
        <label className="td-field">
          <span className="td-label">Etapa a executar</span>
          <select className="td-input" value={chosen} onChange={(event) => setStageChoice(event.target.value)}>
            {available.map((name) => <option key={name} value={name}>{name}{name === work.stage ? " (sugerida)" : ""}</option>)}
          </select>
        </label>
        <button className="td-button td-button--primary" onClick={() => onResult(assumeStage(order.id, work.id, chosen, session), "Etapa assumida.")}>Assumir trabalho</button>
      </>
    );
  }

  if (!mine) {
    return <><span className="td-eyebrow">ETAPA ATUAL</span><h2>{work.stage}</h2><p className="td-hint">Em execução por {work.assignee}.</p></>;
  }

  const suggested = sequence.slice(sequence.indexOf(work.stage) + 1).find((name) => available.includes(name) && name !== work.stage) ?? "";
  const options = available.filter((name) => name !== work.stage);
  const chosenNext = nextStage || suggested;

  const submit = () => {
    const result =
      outcome === "next" ? { kind: "next", stage: chosenNext, assignee } : outcome === "finish" ? { kind: "finish" } : { kind: "hold", justification };
    const message = outcome === "hold" ? "Trabalho colocado em espera." : outcome === "finish" ? "Trabalho concluído." : "Etapa concluída e encaminhada.";
    if (onResult(completeStage(order.id, work.id, result, session, note), message)) {
      setNote("");
      setJustification("");
      setNextStage("");
      setAssignee("");
      setOutcome("next");
    }
  };

  return (
    <>
      <span className="td-eyebrow">ETAPA ATUAL</span>
      <h2>{work.stage}</h2>
      <p className="td-hint">Ao terminar, indique o que acontece a seguir.</p>
      <label className="td-field">
        <span className="td-label">Nota de produção (interna)</span>
        <textarea className="td-input" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Observações desta etapa…" />
      </label>
      <fieldset className="td-outcomes">
        <legend className="td-label">Ao terminar a etapa</legend>
        {([
          ["next", "Passa para outro colaborador"],
          ["finish", "Trabalho concluído"],
          ["hold", "Fica em espera"],
        ]).map(([value, label]) => (
          <label key={value}>
            <input type="radio" name={`outcome-${work.id}`} checked={outcome === value} onChange={() => setOutcome(value)} />
            {label}
          </label>
        ))}
      </fieldset>
      {outcome === "next" && (
        <>
          <label className="td-field">
            <span className="td-label">Próxima etapa</span>
            <select className="td-input" value={chosenNext} onChange={(event) => setNextStage(event.target.value)}>
              {options.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label className="td-field">
            <span className="td-label">Encaminhar para</span>
            <select className="td-input" value={assignee} onChange={(event) => setAssignee(event.target.value)}>
              <option value="">Qualquer colaborador (fica disponível)</option>
              {laboratoryUsers.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
        </>
      )}
      {outcome === "hold" && (
        <label className="td-field">
          <span className="td-label">Justificação obrigatória *</span>
          <textarea className="td-input" value={justification} onChange={(event) => setJustification(event.target.value)} placeholder="Ex.: Aguardar confirmação da cor pelo cliente" />
        </label>
      )}
      <button className="td-button td-button--primary" disabled={outcome === "hold" && !justification.trim()} onClick={submit}>
        {outcome === "next" ? "Concluir e avançar" : outcome === "finish" ? "Concluir trabalho" : "Colocar em espera"}
      </button>
    </>
  );
}

// ----------------------------------------------------------- notas e ficheiros

function NotesAndFiles({ order, session, onResult }) {
  const isClient = session.role === "Cliente";
  const canWrite = can(session.role, "note.write");
  const notes = order.notes.filter((note) => !isClient || note.visibility === "Cliente");
  const files = order.files.filter((file) => !isClient || file.visibility === "Cliente");
  const [text, setText] = useState("");
  const [shared, setShared] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editText, setEditText] = useState("");
  const [editShared, setEditShared] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [picked, setPicked] = useState([]);
  const [category, setCategory] = useState(fileCategories[0]);
  const [fileVisibility, setFileVisibility] = useState("Interno");

  return (
    <div className="td-detail-grid td-detail-grid--two">
      <Panel className="td-card">
        <div className="td-section-title">
          <span className="td-eyebrow">REGISTO</span>
          <h2>Notas</h2>
        </div>
        {canWrite && (
          <div className="td-composer">
            <textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="Escrever uma nota sobre este trabalho…" aria-label="Nova nota" />
            <div>
              <label><input type="checkbox" checked={shared} onChange={(event) => setShared(event.target.checked)} /> Partilhar com o cliente</label>
              <button
                className="td-button td-button--primary"
                onClick={() => {
                  if (onResult(addNote(order.id, { text, visibility: shared ? "Cliente" : "Interno" }, session), shared ? "Nota publicada para o cliente." : "Nota interna adicionada.")) {
                    setText("");
                    setShared(false);
                  }
                }}
              >
                Adicionar nota
              </button>
            </div>
          </div>
        )}
        {notes.length === 0 && <p className="td-hint">Ainda não há notas{isClient ? " partilhadas consigo" : ""}.</p>}
        {[...notes].reverse().map((note) => (
          <article className="td-note" key={note.id}>
            <header>
              <span className="td-avatar">{note.author.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span>
              <p><strong>{note.author}</strong><small>{formatDateTime(note.at)}{note.editedAt ? " · editada" : ""}</small></p>
              <span className={`td-visibility ${note.visibility === "Interno" ? "td-visibility--internal" : ""}`}>{note.visibility}</span>
            </header>
            {editingId === note.id ? (
              <div className="td-note-edit">
                <textarea className="td-input" value={editText} onChange={(event) => setEditText(event.target.value)} aria-label="Editar nota" />
                <label><input type="checkbox" checked={editShared} onChange={(event) => setEditShared(event.target.checked)} /> Partilhar com o cliente</label>
                <div>
                  <button className="td-button td-button--secondary" onClick={() => setEditingId(null)}>Cancelar</button>
                  <button className="td-button td-button--primary" onClick={() => { if (onResult(editNote(order.id, note.id, { text: editText, visibility: editShared ? "Cliente" : "Interno" }, session), "Nota atualizada.")) setEditingId(null); }}>Guardar</button>
                </div>
              </div>
            ) : (
              <>
                <p className="td-note-text">{note.text}</p>
                {canEditNote(session, note.author) && (
                  <div className="td-note-actions">
                    <button onClick={() => { setEditingId(note.id); setEditText(note.text); setEditShared(note.visibility === "Cliente"); }}>Editar</button>
                    <button className="td-link-danger" onClick={() => { if (window.confirm("Eliminar esta nota?")) onResult(deleteNote(order.id, note.id, session), "Nota eliminada."); }}>Eliminar</button>
                  </div>
                )}
              </>
            )}
          </article>
        ))}
      </Panel>

      <Panel className="td-card">
        <div className="td-row-between">
          <div>
            <span className="td-eyebrow">ANEXOS</span>
            <h2>Ficheiros e fotografias</h2>
          </div>
          {can(session.role, "file.upload") && (
            <button className="td-button td-button--secondary" onClick={() => setUploading((current) => !current)}>{uploading ? "Fechar" : "Carregar"}</button>
          )}
        </div>
        {uploading && (
          <div className="td-upload-box">
            <label className="td-field">
              <span className="td-label">Ficheiros</span>
              <input
                className="td-input"
                type="file"
                multiple
                accept=".stl,.jpg,.jpeg,.png,.pdf,.zip"
                onChange={(event) => setPicked(Array.from(event.target.files ?? []).map((file) => ({ name: file.name, size: file.size })))}
              />
            </label>
            <div className="td-grid">
              <label className="td-field">
                <span className="td-label">Categoria</span>
                <select className="td-input" value={category} onChange={(event) => setCategory(event.target.value)}>{fileCategories.map((name) => <option key={name}>{name}</option>)}</select>
              </label>
              <label className="td-field">
                <span className="td-label">Visibilidade</span>
                <select className="td-input" value={fileVisibility} onChange={(event) => setFileVisibility(event.target.value)}>
                  <option value="Interno">Interno (só laboratório)</option>
                  <option value="Cliente">Partilhado com o cliente</option>
                </select>
              </label>
            </div>
            <small className="td-hint">Neste protótipo guarda-se apenas o registo dos ficheiros, não o conteúdo.</small>
            <button
              className="td-button td-button--primary"
              disabled={picked.length === 0}
              onClick={() => {
                if (onResult(addFiles(order.id, picked, { category, visibility: fileVisibility }, session), "Ficheiros adicionados.")) {
                  setPicked([]);
                  setUploading(false);
                }
              }}
            >
              Adicionar {picked.length || ""} ficheiro{picked.length === 1 ? "" : "s"}
            </button>
          </div>
        )}
        {files.length === 0 && <p className="td-hint">Sem ficheiros associados.</p>}
        {files.map((file) => (
          <div className="td-file-row" key={file.id}>
            <span>{file.name.split(".").pop()?.toUpperCase()}</span>
            <p>
              <strong>{file.name}</strong>
              <small>{file.category} · {formatSize(file.size)} · {file.visibility === "Interno" ? "Interno" : "Partilhado"} · {file.uploadedBy}</small>
            </p>
          </div>
        ))}
      </Panel>
    </div>
  );
}

// ---------------------------------------------------------------- histórico

function History({ order, session }) {
  const isClient = session.role === "Cliente";
  const events = [...order.history].filter((event) => !isClient || event.public).sort((a, b) => b.at.localeCompare(a.at));
  return (
    <Panel className="td-card">
      <div className="td-section-title">
        <span className="td-eyebrow">REGISTO DE ALTERAÇÕES</span>
        <h2>Histórico do trabalho</h2>
      </div>
      <ol className="td-timeline td-timeline--long">
        {events.map((event) => (
          <li key={event.id}>
            <i />
            <span>
              <strong>{event.text}</strong>
              <small>{formatDateTime(event.at)}{isClient ? "" : ` · ${event.actor}`}</small>
            </span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
