import { useContext, useEffect, useState } from "react";
import { CSRFTokenContext } from "../contexts";
import { Button, PageHeading } from "./Ui";
import { useApi } from "./useApi";

interface CatalogRecord {
    id: number | null;
    name: string;
    description: string;
    stages?: string[];
}

type Catalogs = Record<string, CatalogRecord[]>;

const TABS = ["Tipos de trabalho", "Etapas", "Materiais", "Cores"];

async function saveRecord(csrfToken: string, payload: object): Promise<string | null> {
    try {
        const response = await fetch("/backoffice/api/catalogs/save/", {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken },
            body: JSON.stringify(payload),
        });
        const result = await response.json().catch(() => ({}));
        return response.ok ? null : (result.error ?? "Não foi possível guardar o registo.");
    } catch {
        return "Não foi possível contactar o servidor.";
    }
}

function CatalogueFormModal({
    catalogue,
    availableStages,
    initial,
    onClose,
    onSaved,
    onStageCreated,
}: {
    catalogue: string;
    availableStages: string[];
    initial?: CatalogRecord;
    onClose: () => void;
    onSaved: (message: string) => void;
    onStageCreated: () => void;
}) {
    const csrfToken = useContext(CSRFTokenContext);
    const [name, setName] = useState(initial?.name ?? "");
    const [description, setDescription] = useState(initial?.description ?? "");
    const [stages, setStages] = useState<string[]>(initial?.stages ?? []);
    const [submitted, setSubmitted] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [extraStages, setExtraStages] = useState<string[]>([]);
    const [newStageOpen, setNewStageOpen] = useState(false);
    const [newStageName, setNewStageName] = useState("");
    const [newStageDescription, setNewStageDescription] = useState("");
    const [newStageError, setNewStageError] = useState("");

    const descriptionRequired = catalogue === "Etapas";
    const stagesRequired = catalogue === "Tipos de trabalho";
    const allStages = [...availableStages, ...extraStages];
    const invalid = !name.trim() || (descriptionRequired && !description.trim()) || (stagesRequired && stages.length === 0);

    const moveStage = (index: number, direction: -1 | 1) => {
        const target = index + direction;
        if (target < 0 || target >= stages.length) return;
        setStages((current) => {
            const next = [...current];
            [next[index], next[target]] = [next[target], next[index]];
            return next;
        });
    };

    async function createStage() {
        const trimmedName = newStageName.trim();
        const trimmedDescription = newStageDescription.trim();
        if (!trimmedName || !trimmedDescription) {
            setNewStageError("Preencha o nome e a descrição da nova etapa.");
            return;
        }
        if (allStages.some((stage) => stage.toLocaleLowerCase("pt-PT") === trimmedName.toLocaleLowerCase("pt-PT"))) {
            setNewStageError("Já existe uma etapa com este nome.");
            return;
        }
        const problem = await saveRecord(csrfToken, { catalogue: "Etapas", name: trimmedName, description: trimmedDescription });
        if (problem) {
            setNewStageError(problem);
            return;
        }
        setExtraStages((current) => [...current, trimmedName]);
        setStages((current) => [...current, trimmedName]);
        setNewStageName("");
        setNewStageDescription("");
        setNewStageError("");
        setNewStageOpen(false);
        onStageCreated();
    }

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        setSubmitted(true);
        if (invalid || saving) return;
        setSaving(true);
        setError("");
        const problem = await saveRecord(csrfToken, {
            catalogue,
            id: initial?.id ?? null,
            name,
            description,
            stages: stagesRequired ? stages : undefined,
        });
        setSaving(false);
        if (problem) {
            setError(problem);
            return;
        }
        onSaved(initial ? `${name.trim()} atualizado.` : `${name.trim()} adicionado a ${catalogue.toLowerCase()}.`);
    }

    return (
        <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <form className={`modal ${catalogue === "Tipos de trabalho" ? "modal--catalogue" : ""}`} onSubmit={submit}>
                <div className="modal__header">
                    <div><span className="eyebrow">CATÁLOGO · {catalogue.toUpperCase()}</span><h2>{initial ? "Editar registo" : "Novo registo"}</h2></div>
                    <button type="button" className="modal__close" onClick={onClose}>×</button>
                </div>
                <p>
                    {catalogue === "Tipos de trabalho"
                        ? "Defina os dados do tipo de trabalho e a sequência de produção utilizada pelo laboratório."
                        : "Este registo ficará disponível nos formulários de criação e edição de trabalhos."}
                </p>
                <label className="field">
                    <span className="field__label">Nome *</span>
                    <input
                        className={submitted && !name.trim() ? "input input--error" : "input"}
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder={catalogue === "Cores" ? "Ex.: VITA B1" : catalogue === "Etapas" ? "Ex.: Prova de estrutura" : "Nome do registo"}
                    />
                    {submitted && !name.trim() && <span className="field__error">O nome é obrigatório.</span>}
                </label>
                {(catalogue === "Tipos de trabalho" || catalogue === "Etapas") && (
                    <label className="field">
                        <span className="field__label">Descrição{descriptionRequired ? " *" : ""}</span>
                        <textarea
                            className={`input ${submitted && descriptionRequired && !description.trim() ? "input--error" : ""}`}
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                            placeholder={catalogue === "Etapas" ? "Descreva o objetivo e o resultado esperado desta etapa" : "Descrição opcional"}
                        />
                        {submitted && descriptionRequired && !description.trim() && <small className="field__error">A descrição é obrigatória.</small>}
                    </label>
                )}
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
                                        {allStages.filter((stage) => !stages.includes(stage)).map((stage) => <option key={stage}>{stage}</option>)}
                                    </select>
                                </label>
                                <button type="button" className="stage-builder__new" onClick={() => { setNewStageOpen((current) => !current); setNewStageError(""); }}>+ Criar etapa</button>
                            </div>
                        </div>
                        {newStageOpen && (
                            <div className="stage-quick-create">
                                <div>
                                    <label className="field">
                                        <span className="field__label">Nome da nova etapa *</span>
                                        <input className="input" value={newStageName} onChange={(event) => setNewStageName(event.target.value)} placeholder="Ex.: Prova de estrutura" />
                                    </label>
                                    <label className="field">
                                        <span className="field__label">Descrição *</span>
                                        <textarea className="input" value={newStageDescription} onChange={(event) => setNewStageDescription(event.target.value)} placeholder="Objetivo e resultado esperado desta etapa" />
                                    </label>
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
                {error && <p role="alert" className="field__error">{error}</p>}
                <div className="modal__actions">
                    <Button variant="secondary" onClick={onClose}>Cancelar</Button>
                    <Button type="submit">{saving ? "A guardar…" : initial ? "Guardar alterações" : "Adicionar registo"}</Button>
                </div>
            </form>
        </div>
    );
}

export default function CatalogsTab() {
    const { data: records, error, retry, reload } = useApi<Catalogs>(
        "/backoffice/api/catalogs/",
        "Não foi possível carregar os catálogos.",
    );
    const [catalogue, setCatalogue] = useState(TABS[0]);
    const [formOpen, setFormOpen] = useState(false);
    const [menuIndex, setMenuIndex] = useState<number | null>(null);
    const [editIndex, setEditIndex] = useState<number | null>(null);
    const [toast, setToast] = useState("");

    useEffect(() => {
        if (!toast) return;
        const timer = window.setTimeout(() => setToast(""), 3500);
        return () => window.clearTimeout(timer);
    }, [toast]);

    if (error) {
        return (
            <section role="alert">
                <p>{error}</p>
                <button type="button" onClick={retry}>Tentar novamente</button>
            </section>
        );
    }

    if (records === null) {
        return <p role="status">A carregar catálogos…</p>;
    }

    const list = records[catalogue] ?? [];
    const editing = editIndex !== null ? list[editIndex] : undefined;

    return (
        <>
            <PageHeading
                eyebrow="CONFIGURAÇÃO"
                title="Catálogos do laboratório"
                description="Gerir referências usadas na criação de trabalhos."
                action={<Button onClick={() => setFormOpen(true)}>+ Novo registo</Button>}
            />
            {toast && <p role="status" className="toast">{toast}</p>}
            <div className="catalogue-tabs">
                {TABS.map((item) => (
                    <button className={catalogue === item ? "is-active" : ""} key={item} onClick={() => { setCatalogue(item); setMenuIndex(null); }}>
                        {item}
                    </button>
                ))}
            </div>
            <section className="panel catalogue-list">
                <div className="catalogue-list__head"><span>Nome</span><span>Descrição</span><span>Estado</span><span /></div>
                {list.map((record, index) => (
                    <div className="catalogue-row" key={record.id ?? record.name}>
                        <strong>{record.name}</strong>
                        <span>
                            {catalogue === "Tipos de trabalho" && record.stages?.length
                                ? `${record.description} · ${record.stages.length} etapas`
                                : record.description}
                        </span>
                        <span className="status status--concluído">Ativo</span>
                        <div className="row-menu">
                            <button aria-label={`Ações para ${record.name}`} aria-expanded={menuIndex === index} onClick={() => setMenuIndex(menuIndex === index ? null : index)}>•••</button>
                            {menuIndex === index && (
                                <>
                                    <div className="row-menu__scrim" onClick={() => setMenuIndex(null)} />
                                    <div className="row-menu__popover">
                                        <button onClick={() => { setEditIndex(index); setMenuIndex(null); }}>Editar</button>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                ))}
                {list.length === 0 && <p className="empty-note">Ainda não existem registos neste catálogo.</p>}
            </section>
            {(formOpen || editing) && (
                <CatalogueFormModal
                    key={editing ? `edit-${editing.id}` : "new"}
                    catalogue={catalogue}
                    availableStages={(records.Etapas ?? []).map((stage) => stage.name)}
                    initial={editing}
                    onClose={() => { setFormOpen(false); setEditIndex(null); }}
                    onSaved={(message) => { setFormOpen(false); setEditIndex(null); setToast(message); reload(); }}
                    onStageCreated={reload}
                />
            )}
        </>
    );
}
