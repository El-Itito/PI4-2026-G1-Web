import { useEffect } from "react";

export interface ToothRecord {
  toothId?: string | number;
  name: string;
}

interface OdontogramProps {
  selected: number[];
  onToggle: (tooth: number) => void;
  teeth: ToothRecord[];
  readonly?: boolean;
}

const upperTeeth = [
  18, 17, 16, 15, 14, 13, 12, 11,
  21, 22, 23, 24, 25, 26, 27, 28,
];

const lowerTeeth = [
  48, 47, 46, 45, 44, 43, 42, 41,
  31, 32, 33, 34, 35, 36, 37, 38,
];

export default function Odontogram({
  selected,
  onToggle,
  teeth,
  readonly = false,
}: OdontogramProps) {
  useEffect(() => {
    for (const tooth of [...upperTeeth, ...lowerTeeth]) {
      const record = teeth.find((item) => Number(item.name) === tooth);
      if (!record || record.toothId === undefined) {
        console.error(`Missing database tooth ID for tooth ${tooth}.`);
      }
    }
  }, [teeth]);

  const renderTooth = (tooth: number) => {
    const record = teeth.find((item) => Number(item.name) === tooth);
    const hasDatabaseId = record?.toothId !== undefined;
    return (
      <button
        disabled={readonly || !hasDatabaseId}
        className={selected.includes(tooth) ? "selected" : ""}
        key={tooth}
        onClick={() => onToggle(tooth)}
        type="button"
        aria-label={`Dente ${tooth}${hasDatabaseId ? "" : " indisponível"}`}
      >
        <i />
        <small>{tooth}</small>
      </button>
    );
  };

  return (
    <div className="odontogram">
      <span className="arch-label">SUPERIOR</span>
      <div className="teeth-row teeth-row--upper">{upperTeeth.map(renderTooth)}</div>
      <div className="mouth-line" />
      <div className="teeth-row teeth-row--lower">{lowerTeeth.map(renderTooth)}</div>
      <span className="arch-label">INFERIOR</span>
      <p className="selected-teeth">
        <strong>{selected.length}</strong> dentes selecionados
        <span>{selected.join(" · ") || "Nenhum"}</span>
      </p>
    </div>
  );
}
