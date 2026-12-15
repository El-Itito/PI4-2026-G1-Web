import type { ReactNode } from "react";

/** Peças visuais do protótipo do Figma usadas nas páginas do BackOffice. */
export function Button({
    children,
    variant = "primary",
    onClick,
    type = "button",
}: {
    children: ReactNode;
    variant?: "primary" | "secondary" | "ghost";
    onClick?: () => void;
    type?: "button" | "submit";
}) {
    return (
        <button className={`button button--${variant}`} onClick={onClick} type={type}>
            {children}
        </button>
    );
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
    action?: ReactNode;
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

export function StatusBadge({ status }: { status: string }) {
    return <span className={`status status--${status.toLowerCase().split(" ").join("-")}`}>{status}</span>;
}
