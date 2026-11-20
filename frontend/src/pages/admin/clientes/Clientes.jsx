"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { clientTypes } from "@/lib/trabalhos/catalog";
import { canManageClients } from "@/lib/trabalhos/permissions";
import { formatDate, initialsOf, newId } from "@/lib/trabalhos/seed";
import { useSession } from "@/lib/trabalhos/session";
import { createClient, isValidNif, updateClient, useTrabalhos } from "@/lib/trabalhos/store";
import { Field, SelectField } from "@/pages/admin/trabalhos/TrabalhoUi";
import "./Clientes.css";

const statuses = ["Ativo", "Por verificar", "Inativo"];
const statusClass = {
  Ativo: "concluído",
  "Por verificar": "por-aprovar",
  Inativo: "em-espera",
};

function StatusPill({ status }) {
  return <span className={`work-status work-status--${statusClass[status]}`}>{status}</span>;
}

export default function Clientes() {
  const data = useTrabalhos();
  const session = useSession();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("Todos os tipos");
  const [statusFilter, setStatusFilter] = useState("Todos os estados");
  const [detailId, setDetailId] = useState(null);
  const [formState, setFormState] = useState(null);
  const [toast, setToast] = useState("");

  const clients = useMemo(() => data?.clients ?? [], [data]);
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase("pt-PT");
    return clients.filter((client) => {
      const matchesSearch =
        !query ||
        [client.name, client.nif, client.email].some((value) => value.toLocaleLowerCase("pt-PT").includes(query));
      return (
        matchesSearch &&
        (typeFilter === "Todos os tipos" || client.type === typeFilter) &&
        (statusFilter === "Todos os estados" || client.status === statusFilter)
      );
    });
  }, [clients, search, typeFilter, statusFilter]);

  if (!data) return <p className="td-loading" aria-busy="true">A carregar…</p>;

  if (!canManageClients(session.role)) {
    return (
      <div className="td-page">
        <div className="td-empty">
          <strong>Sem permissão</strong>
          <p>Só o administrador pode gerir clientes.</p>
          <Link className="td-button td-button--secondary" href="/">Voltar à visão geral</Link>
        </div>
      </div>
    );
  }

  const notify = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 3000);
  };
  const ordersOf = (client) => data.orders.filter((order) => order.client === client.name);
  const detail = clients.find((client) => client.id === detailId);
  const editing = formState?.mode === "edit" ? clients.find((client) => client.id === formState.id) : undefined;
  const toVerify = clients.filter((client) => client.status === "Por verificar").length;

  return (
    <div className="td-page">
      <header className="cl-header">
        <div>
          <span className="td-eyebrow">ADMINISTRAÇÃO</span>
          <h1>Clientes</h1>
          <p>
            {clients.length} {clients.length === 1 ? "cliente" : "clientes"} · {toVerify} por verificar
          </p>
        </div>
        <button className="td-button td-button--primary" onClick={() => setFormState({ mode: "create" })}>
          + Adicionar cliente
        </button>
      </header>

      <section className="cl-filters" aria-label="Filtros">
        <label className="cl-search">
          <span aria-hidden="true">⌕</span>
          <input type="search" placeholder="Pesquisar por nome, NIF ou email…" value={search} onChange={(event) => setSearch(event.target.value)} />
        </label>
        <select aria-label="Tipo de cliente" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
          <option>Todos os tipos</option>
          {clientTypes.map((type) => <option key={type}>{type}</option>)}
        </select>
        <select aria-label="Estado" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option>Todos os estados</option>
          {statuses.map((status) => <option key={status}>{status}</option>)}
        </select>
      </section>

      <p className="cl-results">{filtered.length} {filtered.length === 1 ? "cliente encontrado" : "clientes encontrados"}</p>

      {filtered.length === 0 ? (
        <div className="td-empty">
          <strong>Nenhum cliente encontrado</strong>
          <p>Altere a pesquisa ou os filtros.</p>
        </div>
      ) : (
        <div className="cl-grid">
          {filtered.map((client) => {
            const orders = ordersOf(client);
            const open = orders.filter((order) => order.status !== "Concluído").length;
            return (
              <article className="td-panel cl-card" key={client.id}>
                <div className="cl-card-top">
                  <span className="cl-logo" aria-hidden="true">{initialsOf(client.name)}</span>
                  <StatusPill status={client.status} />
                </div>
                <h2>{client.name}</h2>
                <p>{client.type} · NIF {client.nif}</p>
                <dl className="cl-stats">
                  <div><dt>Trabalhos</dt><dd>{orders.length}</dd></div>
                  <div><dt>Em curso</dt><dd>{open}</dd></div>
                  <div><dt>Médicos</dt><dd>{client.dentists.length}</dd></div>
                </dl>
                <div className="cl-actions">
                  <button className="td-button td-button--secondary" onClick={() => setDetailId(client.id)}>Ver detalhe</button>
                  <button className="td-button td-button--ghost" onClick={() => setFormState({ mode: "edit", id: client.id })}>Editar</button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {detail && (
        <Modal title={detail.name} eyebrow={`CLIENTE · ${detail.id}`} onClose={() => setDetailId(null)}>
          <div className="cl-detail-status">
            <StatusPill status={detail.status} />
            <span>{detail.type}</span>
          </div>
          <dl className="td-data">
            <div><dt>NIF</dt><dd>{detail.nif}</dd></div>
            <div><dt>Email principal</dt><dd>{detail.email}</dd></div>
            <div><dt>Telefone</dt><dd>{detail.phone || "Não indicado"}</dd></div>
            <div><dt>Morada</dt><dd>{detail.address || "Não indicada"}</dd></div>
          </dl>

          <h3 className="cl-subtitle">Médicos dentistas ({detail.dentists.length})</h3>
          {detail.dentists.length === 0 ? (
            <p className="td-hint">Sem médicos dentistas associados.</p>
          ) : (
            <ul className="cl-list">
              {detail.dentists.map((dentist) => (
                <li key={dentist.id}>
                  <strong>{dentist.name}</strong>
                  <small>{[dentist.email, dentist.phone].filter(Boolean).join(" · ") || "Sem contactos"}</small>
                </li>
              ))}
            </ul>
          )}

          <h3 className="cl-subtitle">Trabalhos recentes</h3>
          {ordersOf(detail).length === 0 ? (
            <p className="td-hint">Ainda não existem trabalhos para este cliente.</p>
          ) : (
            <ul className="cl-list">
              {ordersOf(detail).slice(0, 5).map((order) => (
                <li key={order.id}>
                  <Link href={`/trabalhos/${order.id}`}><strong>{order.id} · {order.patient}</strong></Link>
                  <small>{order.status} · criado em {formatDate(order.createdAt)}</small>
                </li>
              ))}
            </ul>
          )}

          <div className="cl-modal-actions">
            <button className="td-button td-button--secondary" onClick={() => setDetailId(null)}>Fechar</button>
            <button className="td-button td-button--primary" onClick={() => { setDetailId(null); setFormState({ mode: "edit", id: detail.id }); }}>Editar cliente</button>
          </div>
        </Modal>
      )}

      {formState && (formState.mode === "create" || editing) && (
        <ClientForm
          key={editing?.id ?? "novo"}
          initial={editing}
          onClose={() => setFormState(null)}
          onSaved={(message) => {
            setFormState(null);
            notify(message);
          }}
        />
      )}

      {toast && <div className="td-toast" role="status">{toast}</div>}
    </div>
  );
}

function Modal({ title, eyebrow, onClose, children }) {
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="cl-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="cl-modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="cl-modal-header">
          <div>
            <span className="td-eyebrow">{eyebrow}</span>
            <h2>{title}</h2>
          </div>
          <button type="button" className="cl-close" aria-label="Fechar" onClick={onClose}>×</button>
        </div>
        {children}
      </section>
    </div>
  );
}

function ClientForm({ initial, onClose, onSaved }) {
  const session = useSession();
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState(initial?.type ?? clientTypes[0]);
  const [nif, setNif] = useState(initial?.nif ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [status, setStatus] = useState(initial?.status ?? "Por verificar");
  const [dentists, setDentists] = useState(() =>
    (initial?.dentists ?? []).map((dentist) => ({ ...dentist, key: dentist.id })),
  );
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState("");

  const errors = {
    name: !name.trim() ? "Indique o nome da entidade." : "",
    nif: !nif.trim() ? "Indique o NIF." : !isValidNif(nif) ? "O NIF não é válido." : "",
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? "Indique um email válido." : "",
  };
  const dentistInvalid = dentists.some((dentist) => !dentist.name.trim());
  const invalid = Object.values(errors).some(Boolean) || dentistInvalid;

  const updateDentist = (key, changes) =>
    setDentists((current) => current.map((dentist) => (dentist.key === key ? { ...dentist, ...changes } : dentist)));

  const submit = (event) => {
    event.preventDefault();
    setSubmitted(true);
    setServerError("");
    if (invalid) return;
    const input = {
      name,
      type,
      nif,
      email,
      phone,
      address,
      status,
      dentists: dentists.map(({ id, name: dentistName, email: dentistEmail, phone: dentistPhone }) => ({ id, name: dentistName, email: dentistEmail, phone: dentistPhone })),
    };
    const result = initial ? updateClient(initial.id, input, session) : createClient(input, session);
    if (!result.ok) {
      setServerError(result.error);
      return;
    }
    onSaved(initial ? "Cliente atualizado." : "Cliente criado com sucesso.");
  };

  return (
    <Modal title={initial ? "Editar cliente" : "Adicionar cliente"} eyebrow="ADMINISTRAÇÃO" onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="td-grid">
          <Field label="Nome da entidade *" value={name} onChange={setName} placeholder="Ex.: Clínica Horizonte" error={submitted ? errors.name : ""} />
          <SelectField label="Tipo de cliente" value={type} onChange={setType} options={clientTypes} />
          <Field label="NIF *" value={nif} onChange={setNif} placeholder="000000000" error={submitted ? errors.nif : ""} />
          <Field label="Email principal *" type="email" value={email} onChange={setEmail} placeholder="geral@clinica.pt" error={submitted ? errors.email : ""} />
          <Field label="Telefone" value={phone} onChange={setPhone} placeholder="+351 210 000 000" />
          <SelectField label="Estado da conta" value={status} onChange={(value) => setStatus(value)} options={statuses} />
        </div>
        <Field label="Morada" value={address} onChange={setAddress} placeholder="Rua, número, código postal e localidade" />
        <p className="cl-notice">
          <strong>Verificação de acesso</strong>
          Contas &ldquo;Por verificar&rdquo; ou &ldquo;Inativo&rdquo; não recebem novos pedidos até serem ativadas.
        </p>

        <div className="cl-dentists-head">
          <div>
            <h3 className="cl-subtitle">Médicos dentistas</h3>
            <small className="td-hint">Aparecem na escolha do médico ao criar um trabalho deste cliente.</small>
          </div>
          <button type="button" className="td-button td-button--secondary" onClick={() => setDentists((current) => [...current, { key: newId("D"), name: "", email: "", phone: "" }])}>
            + Adicionar médico
          </button>
        </div>
        {dentists.length === 0 && <div className="td-empty-box">Nenhum médico dentista adicionado.</div>}
        {dentists.map((dentist, index) => (
          <div className="cl-dentist-row" key={dentist.key}>
            <span>{index + 1}</span>
            <div className="cl-dentist-fields">
              <Field label="Nome *" value={dentist.name} onChange={(value) => updateDentist(dentist.key, { name: value })} placeholder="Dr. Pedro Alves" error={submitted && !dentist.name.trim() ? "Indique o nome." : ""} />
              <Field label="Email" type="email" value={dentist.email} onChange={(value) => updateDentist(dentist.key, { email: value })} />
              <Field label="Telefone" value={dentist.phone} onChange={(value) => updateDentist(dentist.key, { phone: value })} />
            </div>
            <button type="button" aria-label={`Remover ${dentist.name || `médico ${index + 1}`}`} onClick={() => setDentists((current) => current.filter((item) => item.key !== dentist.key))}>×</button>
          </div>
        ))}

        {submitted && invalid && <div className="td-alert" role="alert">Reveja os campos assinalados.</div>}
        {serverError && <div className="td-alert" role="alert">{serverError}</div>}

        <div className="cl-modal-actions">
          <button type="button" className="td-button td-button--secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="td-button td-button--primary">{initial ? "Guardar alterações" : "Criar cliente"}</button>
        </div>
      </form>
    </Modal>
  );
}
