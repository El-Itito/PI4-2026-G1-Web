import { useState } from "react";
import { Button, Field, SelectField, StatusBadge, PageHeading } from "../backoffice/componentes";
import { type ClientRecord } from "../backoffice/dados";

export default function Clients({ showToast }: { showToast: (message: string) => void }) {
  const [creating, setCreating] = useState(false);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const [clients, setClients] = useState<ClientRecord[]>([
    { id: "CLI-001", name: "Clínica Exemplo", type: "Clínica", nif: "123 456 789", email: "geral@clinicaexemplo.pt", phone: "+351 210 100 200", address: "Av. da República, 120, Lisboa", status: "Ativo", jobs: 12 },
    { id: "CLI-002", name: "Clínica Santa Luzia", type: "Clínica", nif: "245 781 963", email: "geral@santaluzia.pt", phone: "+351 220 300 400", address: "Rua de Santa Luzia, 42, Porto", status: "Por verificar", jobs: 7 },
    { id: "CLI-003", name: "Consultório Dr. Vale", type: "Consultório", nif: "198 524 761", email: "geral@consultoriovale.pt", phone: "+351 234 500 600", address: "Praça Central, 8, Aveiro", status: "Ativo", jobs: 4 },
  ]);
  const detailClient = clients.find((client) => client.id === detailId);
  const editClient = clients.find((client) => client.id === editId);
  return (
    <>
      <PageHeading eyebrow="ADMINISTRAÇÃO" title="Clientes" description={`${clients.length} clientes · ${clients.filter((client) => client.status === "Por verificar").length} por verificar`} action={<Button onClick={() => setCreating(true)}>+ Adicionar cliente</Button>} />
      <section className="filter-bar"><label className="search-field"><span>⌕</span><input placeholder="Pesquisar cliente ou NIF…" /></label><select><option>Todos os tipos</option><option>Clínica</option><option>Consultório</option></select><select><option>Todos os estados</option><option>Ativo</option><option>Por verificar</option></select></section>
      <div className="client-grid">
        {clients.map((client) => (
          <article className="panel client-card" key={client.id}>
            <div className="client-card__top"><span className="client-logo">{client.name.split(" ").slice(0, 2).map((word) => word[0]).join("")}</span><StatusBadge status={client.status === "Ativo" ? "Em produção" : "Por aprovar"} /></div>
            <h2>{client.name}</h2><p>{client.type} · NIF {client.nif}</p>
            <div className="client-stats"><span><strong>{client.jobs}</strong><small>Trabalhos</small></span></div>
            <div className="client-card__actions"><Button variant="secondary" onClick={() => setDetailId(client.id)}>Ver detalhe</Button><Button variant="ghost" onClick={() => setEditId(client.id)}>Editar</Button></div>
          </article>
        ))}
      </div>
      {detailClient && (
        <ClientDetailModal
          client={detailClient}
          onClose={() => setDetailId(null)}
          onEdit={() => {
            setDetailId(null);
            setEditId(detailClient.id);
          }}
        />
      )}
      {(creating || editClient) && (
        <ClientFormModal
          initial={editClient}
          onClose={() => { setCreating(false); setEditId(null); }}
          onSave={(client) => {
            setClients((current) => editClient
              ? current.map((item) => item.id === editClient.id ? client : item)
              : [client, ...current],
            );
            setCreating(false);
            setEditId(null);
            showToast(editClient ? "Cliente atualizado." : "Cliente criado com sucesso.");
          }}
        />
      )}
    </>
  );
}

export function ClientDetailModal({
  client,
  onClose,
  onEdit,
}: {
  client: ClientRecord;
  onClose: () => void;
  onEdit: () => void;
}) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal modal--form client-detail-modal" role="dialog" aria-modal="true" aria-label={`Detalhes de ${client.name}`}>
        <div className="modal__header">
          <div><span className="eyebrow">CLIENTE · {client.id}</span><h2>{client.name}</h2></div>
          <button type="button" className="modal__close" onClick={onClose}>×</button>
        </div>
        <div className="client-detail-status"><StatusBadge status={client.status === "Ativo" ? "Em produção" : "Por aprovar"} /><span>{client.type}</span></div>
        <dl className="data-grid client-detail-data">
          <div><dt>NIF</dt><dd>{client.nif}</dd></div>
          <div><dt>Email principal</dt><dd>{client.email}</dd></div>
          <div><dt>Telefone</dt><dd>{client.phone || "Não indicado"}</dd></div>
          <div><dt>Morada</dt><dd>{client.address || "Não indicada"}</dd></div>
        </dl>
        <div className="modal__actions"><Button variant="secondary" onClick={onClose}>Fechar</Button><Button onClick={onEdit}>Editar cliente</Button></div>
      </section>
    </div>
  );
}

export function ClientFormModal({
  initial,
  onClose,
  onSave,
}: {
  initial?: ClientRecord;
  onClose: () => void;
  onSave: (client: ClientRecord) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [type, setType] = useState(initial?.type ?? "Clínica");
  const [nif, setNif] = useState(initial?.nif ?? "");
  const [email, setEmail] = useState(initial?.email ?? "");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [address, setAddress] = useState(initial?.address ?? "");
  const [status, setStatus] = useState(initial?.status ?? "Por verificar");
  const [submitted, setSubmitted] = useState(false);
  const invalid = !name.trim() || !nif.trim() || !email.trim();
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="modal modal--form client-form-modal" onSubmit={(event) => {
        event.preventDefault();
        setSubmitted(true);
        if (!invalid) {
          onSave({
            id: initial?.id ?? `CLI-${Date.now()}`,
            name: name.trim(),
            type,
            nif: nif.trim(),
            email: email.trim(),
            phone: phone.trim(),
            address: address.trim(),
            status,
            jobs: initial?.jobs ?? 0,
          });
        }
      }}>
        <div className="modal__header"><div><span className="eyebrow">ADMINISTRAÇÃO</span><h2>{initial ? "Editar cliente" : "Adicionar cliente"}</h2></div><button type="button" className="modal__close" onClick={onClose}>×</button></div>
        <p>{initial ? "Atualize os dados da entidade." : "Registe os dados da nova entidade."}</p>
        <div className="field-grid">
          <Field label="Nome da entidade *" value={name} onChange={setName} placeholder="Ex.: Clínica Horizonte" error={submitted && !name.trim() ? "Indique o nome do cliente." : undefined} />
          <SelectField label="Tipo de cliente" value={type} onChange={setType} options={["Clínica", "Consultório", "Dentista independente", "Outra entidade"]} />
          <Field label="NIF *" value={nif} onChange={setNif} placeholder="000 000 000" error={submitted && !nif.trim() ? "Indique o NIF." : undefined} />
          <Field label="Email principal *" value={email} onChange={setEmail} placeholder="geral@clinica.pt" type="email" error={submitted && !email.trim() ? "Indique um email válido." : undefined} />
          <Field label="Telefone" value={phone} onChange={setPhone} placeholder="+351 210 000 000" />
          <SelectField label="Estado da conta" value={status} onChange={setStatus} options={["Por verificar", "Ativo", "Inativo"]} />
        </div>
        <Field label="Morada" value={address} onChange={setAddress} placeholder="Rua, número, código postal e localidade" />
        <div className="modal__notice"><strong>Verificação de acesso</strong><span>Contas “Por verificar” não conseguem entrar na plataforma até serem aprovadas por um administrador.</span></div>
        <div className="modal__actions"><Button variant="secondary" onClick={onClose}>Cancelar</Button><Button type="submit">{initial ? "Guardar alterações" : "Criar cliente"}</Button></div>
      </form>
    </div>
  );
}
