import "@/pages/admin/trabalhos/Trabalhos.css";
import "./TrabalhoDetalhe.css";

/** Para o cliente o estado é simplificado: "Em curso" ou "Concluído". */
export function StatusBadge({ status, simple = false }) {
  const shown = simple ? (status === "Concluído" ? "Concluído" : "Em curso") : status;
  const modifier = simple ? (status === "Concluído" ? "concluído" : "em-produção") : status.replaceAll(" ", "-").toLowerCase();
  return <span className={`work-status work-status--${modifier}`}>{shown}</span>;
}

export function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  error,
  disabled = false,
  min,
  max,
}) {
  return (
    <label className="td-field">
      <span className="td-label">{label}</span>
      <input
        className={error ? "td-input td-input--error" : "td-input"}
        type={type}
        value={value}
        placeholder={placeholder}
        disabled={disabled}
        min={min}
        max={max}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && <span className="td-error">{error}</span>}
    </label>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  disabled = false,
  placeholder,
  error,
}) {
  return (
    <label className="td-field">
      <span className="td-label">{label}</span>
      <select
        className={error ? "td-input td-input--error" : "td-input"}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      {error && <span className="td-error">{error}</span>}
    </label>
  );
}

export function TextArea({
  label,
  value,
  onChange,
  placeholder,
  error,
}) {
  return (
    <label className="td-field">
      <span className="td-label">{label}</span>
      <textarea
        className={error ? "td-input td-input--error" : "td-input"}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {error && <span className="td-error">{error}</span>}
    </label>
  );
}

export function Panel({ children, className = "" }) {
  return <section className={`td-panel ${className}`}>{children}</section>;
}

const upper = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const lower = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];

export function Odontograma({
  selected,
  onToggle,
  readonly = false,
}) {
  const row = (teeth, modifier) => (
    <div className={`td-teeth td-teeth--${modifier}`} role="group" aria-label={modifier === "upper" ? "Arcada superior" : "Arcada inferior"}>
      {teeth.map((tooth) => {
        const isSelected = selected.includes(tooth);
        return (
          <button
            type="button"
            key={tooth}
            disabled={readonly}
            className={isSelected ? "is-selected" : ""}
            aria-pressed={isSelected}
            aria-label={`Dente ${tooth}`}
            onClick={() => onToggle?.(tooth)}
          >
            <i />
            <small>{tooth}</small>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="td-odontogram">
      <span className="td-arch">SUPERIOR</span>
      {row(upper, "upper")}
      <div className="td-mouth-line" />
      {row(lower, "lower")}
      <span className="td-arch">INFERIOR</span>
      <p className="td-selected-teeth">
        <strong>{selected.length}</strong> {selected.length === 1 ? "dente selecionado" : "dentes selecionados"}
        <span>{[...selected].sort((a, b) => a - b).join(" · ") || "Nenhum"}</span>
      </p>
    </div>
  );
}

export function formatSize(bytes) {
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1).replace(".", ",")} MB`;
  return `${Math.max(1, Math.round(bytes / 1000))} KB`;
}

/**
 * O Next.js trata tudo o que está em `src/pages/` como rota (Pages Router) e
 * exige um `export default`. Este ficheiro só contém componentes partilhados,
 * por isso a rota que cria fica vazia.
 */
export default function TrabalhoUiRoute() {
  return null;
}
