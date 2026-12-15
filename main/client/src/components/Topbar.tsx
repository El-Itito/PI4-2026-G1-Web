const logo = `${import.meta.env.BASE_URL}logo.svg`;

/** Barra de cima do protótipo: logótipo (telemóvel), estado e avatar. */
export default function Topbar({ onHome }: { onHome: () => void }) {
    return (
        <header className="topbar">
            <button className="mobile-brand" type="button" onClick={onHome}>
                <img src={logo} alt="Logotipo" />
            </button>
            <div className="topbar__context">
                <span className="live-dot" />
                <span>Operação atualizada</span>
            </div>
        </header>
    );
}
