/** Peças do protótipo usadas em Funções e Catálogos. */
export function PageHeading({ eyebrow, title, description, action }) {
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

export function Button({ variant = "primary", type = "button", children, ...props }) {
  return (
    <button type={type} className={`button button--${variant}`} {...props}>
      {children}
    </button>
  );
}

export function Field({ label, value, onChange, ...props }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      <input className="input" value={value} onChange={(event) => onChange(event.target.value)} {...props} />
    </label>
  );
}

export function Modal({ eyebrow, title, className = "", onClose, onSubmit, children }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form
        className={`modal ${className}`}
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit();
        }}
      >
        <div className="modal__header">
          <div>
            <span className="eyebrow">{eyebrow}</span>
            <h2>{title}</h2>
          </div>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Fechar">×</button>
        </div>
        {children}
      </form>
    </div>
  );
}
