import { useState } from "react";
import { type OrderStatus } from "./dados";

export const logo = `${import.meta.env.BASE_URL}logo.svg`;

export function PublicBrand({ light = false }: { light?: boolean }) {
  return (
    <button className={`public-brand ${light ? "public-brand--light" : ""}`} onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
      <img className="public-brand__logo" src={logo} alt="Logotipo" />
    </button>
  );
}

export function Button({
  children,
  variant = "primary",
  onClick,
  type = "button",
  disabled = false,
  className = "",
}: {
  children: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button className={`button button--${variant} ${className}`} onClick={onClick} type={type} disabled={disabled}>
      {children}
    </button>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  error,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  error?: string;
  disabled?: boolean;
}) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input
        className={error ? "input input--error" : "input"}
        type={type}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && <span className="field__error">{error}</span>}
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  disabled?: boolean;
}) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <select className="input" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

export function SearchableSelect({
  label,
  value,
  onChange,
  options,
  suggested,
  emptyOption,
  placeholder = "Pesquisar…",
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  suggested?: string;
  emptyOption?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const filtered = options.filter((option) => option.toLocaleLowerCase("pt-PT").includes(query.toLocaleLowerCase("pt-PT")));
  const selectedLabel = value || emptyOption || "Selecionar…";
  return (
    <div className="field searchable-select">
      <span className="field__label">{label}</span>
      <button type="button" className={`input searchable-select__trigger ${open ? "is-open" : ""}`} onClick={() => { setOpen((current) => !current); setQuery(""); }} aria-haspopup="listbox" aria-expanded={open}>
        <span>{selectedLabel}</span><i>⌄</i>
      </button>
      {open && (
        <>
          <button type="button" className="searchable-select__scrim" onClick={() => setOpen(false)} aria-label="Fechar opções" />
          <div className="searchable-select__popover">
            <div className="searchable-select__search"><span>⌕</span><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} /></div>
            <div className="searchable-select__options" role="listbox">
              {emptyOption && !query && <button type="button" className={!value ? "is-selected" : ""} onClick={() => { onChange(""); setOpen(false); }}>{emptyOption}</button>}
              {filtered.map((option) => (
                <button type="button" className={value === option ? "is-selected" : ""} key={option} onClick={() => { onChange(option); setOpen(false); }}>
                  <span>{option}</span>{option === suggested && <small>Sugerida</small>}
                </button>
              ))}
              {filtered.length === 0 && <p>Nenhum resultado encontrado.</p>}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export function StatusBadge({ status, simple = false }: { status: OrderStatus; simple?: boolean }) {
  if (simple) {
    const finishedStatus = status === "Concluído";
    return <span className={`status status--${finishedStatus ? "concluído" : "em-produção"}`}>{finishedStatus ? "Concluído" : "Em curso"}</span>;
  }
  return <span className={`status status--${status.toLowerCase().split(" ").join("-")}`}>{status}</span>;
}

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

export function Odontogram({
  selected,
  onToggle,
  readonly = false,
}: {
  selected: number[];
  onToggle: (tooth: number) => void;
  readonly?: boolean;
}) {
  const upper = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
  const lower = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
  return (
    <div className="odontogram">
      <span className="arch-label">SUPERIOR</span>
      <div className="teeth-row teeth-row--upper">
        {upper.map((tooth) => <button disabled={readonly} className={selected.includes(tooth) ? "selected" : ""} key={tooth} onClick={() => onToggle(tooth)}><i /><small>{tooth}</small></button>)}
      </div>
      <div className="mouth-line" />
      <div className="teeth-row teeth-row--lower">
        {lower.map((tooth) => <button disabled={readonly} className={selected.includes(tooth) ? "selected" : ""} key={tooth} onClick={() => onToggle(tooth)}><i /><small>{tooth}</small></button>)}
      </div>
      <span className="arch-label">INFERIOR</span>
      <p className="selected-teeth"><strong>{selected.length}</strong> dentes selecionados <span>{selected.join(" · ") || "Nenhum"}</span></p>
    </div>
  );
}
