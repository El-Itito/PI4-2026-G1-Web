import Cookies from "js-cookie";
import { initials, roleLabel, useMe } from "./useMe";

/** Perfil no fundo do menu, com o botão para terminar sessão (como no protótipo). */
export default function SidebarProfile({ userId }: { userId: unknown }) {
    const me = useMe(userId);

    const logout = () => {
        Cookies.remove("token");
        window.location.assign("/backoffice/login");
    };

    return (
        <div className="profile">
            <span className="avatar">{me ? initials(me.name) : ""}</span>
            <span>
                <strong>{me?.name ?? "A carregar…"}</strong>
                <small>{me ? roleLabel(me.accountType) : ""}</small>
            </span>
            <button className="profile__logout" type="button" onClick={logout} aria-label="Terminar sessão" title="Terminar sessão">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
            </button>
        </div>
    );
}
