import { useState } from "react";

export interface SearchableOption {
  id: string | number;
  name: string;
}

interface SearchableSelectProps {
  label: string;
  value: string;
  options: SearchableOption[];
  onChange: (option: SearchableOption) => void;
  placeholder?: string;
  error?: string;
}

export default function SearchableSelect({
  label,
  value,
  options,
  onChange,
  placeholder = "Selecione…",
  error,
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const filteredOptions = options.filter((option) =>
    option.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );

  const close = () => {
    setIsOpen(false);
    setQuery("");
  };

  return (
    <div className="field">
      <span className="field__label">{label}</span>
      <div className="searchable-select">
        <button
          type="button"
          className={`input searchable-select__trigger ${isOpen ? "is-open" : ""}`}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
        >
          <span>{value || placeholder}</span>
          <i aria-hidden="true">{isOpen ? "⌃" : "⌄"}</i>
        </button>
        {isOpen && (
          <>
            <button
              type="button"
              className="searchable-select__scrim"
              aria-label={`Fechar opções de ${label}`}
              onClick={close}
            />
            <div className="searchable-select__popover">
              <label className="searchable-select__search">
                <span aria-hidden="true">⌕</span>
                <input
                  autoFocus
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={`Pesquisar ${label.toLocaleLowerCase()}…`}
                  aria-label={`Pesquisar ${label.toLocaleLowerCase()}`}
                />
              </label>
              <div className="searchable-select__options" role="listbox" aria-label={label}>
                {filteredOptions.map((option) => (
                  <button
                    type="button"
                    role="option"
                    aria-selected={value === option.name}
                    className={value === option.name ? "is-selected" : ""}
                    key={option.id}
                    onClick={() => {
                      onChange(option);
                      close();
                    }}
                  >
                    {option.name}
                    {value === option.name && <small>Selecionado</small>}
                  </button>
                ))}
                {filteredOptions.length === 0 && <p>Nenhuma opção encontrada.</p>}
              </div>
            </div>
          </>
        )}
      </div>
      {error && <span className="field__error">{error}</span>}
    </div>
  );
}
