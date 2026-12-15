import { useContext, useEffect, useState } from "react";
import { CSRFTokenContext } from "../contexts";
import { Button, PageHeading, StatusBadge } from "./Ui";
import { useApi } from "./useApi";

interface ClientRecord {
    id: number;
    userId: number | null;
    name: string;
    email: string;
    phone: string;
    nif: string;
    address: string;
    status: string;
    jobs: number;
}

const STATUSES = ["Ativo", "Por verificar", "Inativo"];

function ClientDetailModal({ client, onClose, onEdit }: { client: ClientRecord; onClose: () => void; onEdit: () => void }) {
    return (
        <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <section className="modal modal--form client-detail-modal" role="dialog" aria-modal="true" aria-label={`Detalhes de ${client.name}`}>
                <div className="modal__header">
                    <div><span className="eyebrow">CLIENTE · CLI-{String(client.id).padStart(3, "0")}</span><h2>{client.name}</h2></div>
                    <button type="button" className="modal__close" onClick={onClose}>×</button>
                </div>
                <div className="client-detail-status"><StatusBadge status={client.status} /></div>
                <dl className="data-grid client-detail-data">
                    <div><dt>NIF</dt><dd>{client.nif}</dd></div>
                    <div><dt>Email principal</dt><dd>{client.email || "Não indicado"}</dd></div>
                    <div><dt>Telefone</dt><dd>{client.phone || "Não indicado"}</dd></div>
                    <div><dt>Morada</dt><dd>{client.address || "Não indicada"}</dd></div>
                </dl>
                <div className="modal__actions"><Button variant="secondary" onClick={onClose}>Fechar</Button><Button onClick={onEdit}>Editar cliente</Button></div>
            </section>
        </div>
    );
}

function ClientFormModal({
    initial,
    onClose,
    onSaved,
}: {
    initial?: ClientRecord;
    onClose: () => void;
    onSaved: (message: string) => void;
}) {
    const csrfToken = useContext(CSRFTokenContext);
    const [name, setName] = useState(initial?.name ?? "");
    const [nif, setNif] = useState(initial?.nif ?? "");
    const [email, setEmail] = useState(initial?.email ?? "");
    const [phone, setPhone] = useState(initial?.phone ?? "");
    const [address, setAddress] = useState(initial?.address ?? "");
    const [status, setStatus] = useState(initial?.status ?? "Por verificar");
    const [password, setPassword] = useState("");
    const [submitted, setSubmitted] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");

    const invalid = !name.trim() || !nif.trim() || !email.trim() || (!initial && password.length < 6);

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        setSubmitted(true);
        if (invalid || saving) return;
        setSaving(true);
        setError("");
        try {
            const response = await fetch(
                initial ? `/backoffice/api/clients/${initial.id}/update/` : "/backoffice/api/clients/create/",
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken },
                    body: JSON.stringify({ name, nif, email, phone, address, status, password }),
                },
            );
            const result = await response.json().catch(() => ({}));
            if (!response.ok) {
                setError(result.error ?? "Não foi possível guardar o cliente.");
                return;
            }
            onSaved(initial ? "Cliente atualizado." : "Cliente criado com sucesso.");
        } catch {
            setError("Não foi possível contactar o servidor.");
        } finally {
            setSaving(false);
        }
    }

    const field = (label: string, value: string, onChange: (value: string) => void, placeholder: string, problem?: string, type = "text") => (
        <label className="field">
            <span className="field__label">{label}</span>
            <input className={problem ? "input input--error" : "input"} type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
            {problem && <span className="field__error">{problem}</span>}
        </label>
    );

    return (
        <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
            <form className="modal modal--form client-form-modal" onSubmit={submit}>
                <div className="modal__header">
                    <div><span className="eyebrow">ADMINISTRAÇÃO</span><h2>{initial ? "Editar cliente" : "Adicionar cliente"}</h2></div>
                    <button type="button" className="modal__close" onClick={onClose}>×</button>
                </div>
                <p>{initial ? "Atualize os dados da entidade." : "Registe os dados da nova entidade."}</p>
                <div className="field-grid">
                    {field("Nome da entidade *", name, setName, "Ex.: Clínica Horizonte", submitted && !name.trim() ? "Indique o nome do cliente." : undefined)}
                    {field("NIF *", nif, setNif, "000 000 000", submitted && !nif.trim() ? "Indique o NIF." : undefined)}
                    {field("Email principal *", email, setEmail, "geral@clinica.pt", submitted && !email.trim() ? "Indique um email válido." : undefined, "email")}
                    {field("Telefone", phone, setPhone, "+351 210 000 000")}
                    <label className="field">
                        <span className="field__label">Estado da conta</span>
                        <select className="input" value={status} onChange={(event) => setStatus(event.target.value)}>
                            {STATUSES.map((item) => <option key={item}>{item}</option>)}
                        </select>
                    </label>
                    {!initial && field("Palavra-passe inicial *", password, setPassword, "Mínimo 6 caracteres", submitted && password.length < 6 ? "Mínimo de 6 caracteres." : undefined, "password")}
                </div>
                {field("Morada", address, setAddress, "Rua, número, código postal e localidade")}
                <div className="modal__notice"><strong>Verificação de acesso</strong><span>Contas “Por verificar” não conseguem entrar na plataforma até serem aprovadas por um administrador.</span></div>
                {error && <p role="alert" className="field__error">{error}</p>}
                <div className="modal__actions">
                    <Button variant="secondary" onClick={onClose}>Cancelar</Button>
                    <Button type="submit">{saving ? "A guardar…" : initial ? "Guardar alterações" : "Criar cliente"}</Button>
                </div>
            </form>
        </div>
    );
}

export default function ClientsTab() {
    const { data: clients, error, retry, reload } = useApi<ClientRecord[]>(
        "/backoffice/api/clients/",
        "Não foi possível carregar os clientes.",
    );
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("Todos os estados");
    const [detailId, setDetailId] = useState<number | null>(null);
    const [editId, setEditId] = useState<number | null>(null);
    const [creating, setCreating] = useState(false);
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

    if (clients === null) {
        return <p role="status">A carregar clientes…</p>;
    }

    const filtered = clients.filter(
        (client) =>
            `${client.name} ${client.nif}`.toLowerCase().includes(search.toLowerCase()) &&
            (status === "Todos os estados" || client.status === status),
    );
    const detailClient = clients.find((client) => client.id === detailId);
    const editClient = clients.find((client) => client.id === editId);

    return (
        <>
            <PageHeading
                eyebrow="ADMINISTRAÇÃO"
                title="Clientes"
                description={`${clients.length} clientes · ${clients.filter((client) => client.status === "Por verificar").length} por verificar`}
                action={<Button onClick={() => setCreating(true)}>+ Adicionar cliente</Button>}
            />
            {toast && <p role="status" className="toast">{toast}</p>}
            <section className="filter-bar">
                <label className="search-field">
                    <span>⌕</span>
                    <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Pesquisar cliente ou NIF…" />
                </label>
                <select value={status} onChange={(event) => setStatus(event.target.value)}>
                    <option>Todos os estados</option>
                    {STATUSES.map((item) => <option key={item}>{item}</option>)}
                </select>
            </section>
            {filtered.length === 0 && (
                <div className="empty-state"><strong>Nenhum cliente encontrado</strong><p>Altere a pesquisa ou os filtros aplicados.</p></div>
            )}
            <div className="client-grid">
                {filtered.map((client) => (
                    <article className="panel client-card" key={client.id}>
                        <div className="client-card__top">
                            <span className="client-logo">{client.name.split(" ").slice(0, 2).map((word) => word[0]).join("")}</span>
                            <StatusBadge status={client.status} />
                        </div>
                        <h2>{client.name}</h2>
                        <p>NIF {client.nif}</p>
                        <div className="client-stats"><span><strong>{client.jobs}</strong><small>Trabalhos</small></span></div>
                        <div className="client-card__actions">
                            <Button variant="secondary" onClick={() => setDetailId(client.id)}>Ver detalhe</Button>
                            <Button variant="ghost" onClick={() => setEditId(client.id)}>Editar</Button>
                        </div>
                    </article>
                ))}
            </div>
            {detailClient && (
                <ClientDetailModal
                    client={detailClient}
                    onClose={() => setDetailId(null)}
                    onEdit={() => { setDetailId(null); setEditId(detailClient.id); }}
                />
            )}
            {(creating || editClient) && (
                <ClientFormModal
                    initial={editClient}
                    onClose={() => { setCreating(false); setEditId(null); }}
                    onSaved={(message) => { setCreating(false); setEditId(null); setToast(message); reload(); }}
                />
            )}
        </>
    );
}
