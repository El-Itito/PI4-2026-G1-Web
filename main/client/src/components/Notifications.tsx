import { useEffect, useState } from "react";
import { useApi } from "./useApi";

interface Notice {
    id: number;
    workId: number;
    author: string;
    content: string;
    time: string;
}

const REFRESH_MS = 15_000;
const SEEN_KEY = "notifications-seen";

function relativeTime(iso: string) {
    const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
    if (Number.isNaN(minutes)) return "";
    if (minutes < 1) return "Agora mesmo";
    if (minutes < 60) return `Há ${minutes} minutos`;
    if (minutes < 60 * 24) return `Há ${Math.round(minutes / 60)} horas`;
    return `Há ${Math.round(minutes / (60 * 24))} dias`;
}

/** Sino da barra de cima: mostra as notas novas colocadas nos trabalhos. */
export default function Notifications({ userId }: { userId: unknown }) {
    const { data, error, reload } = useApi<Notice[]>(
        `/backoffice/api/notifications/${encodeURIComponent(String(userId))}/`,
        "Não foi possível carregar as notificações.",
    );
    const [open, setOpen] = useState(false);
    const [seen, setSeen] = useState(() => Number(localStorage.getItem(`${SEEN_KEY}-${String(userId)}`) ?? 0));

    // Pergunta por notas novas a cada 15 s (e logo que o separador volta a ficar visível)
    useEffect(() => {
        const refresh = () => document.visibilityState === "visible" && reload();
        const timer = window.setInterval(refresh, REFRESH_MS);
        document.addEventListener("visibilitychange", refresh);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", refresh);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        if (!open) return;
        const close = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
        window.addEventListener("keydown", close);
        return () => window.removeEventListener("keydown", close);
    }, [open]);

    const notices = data ?? [];
    const unread = notices.filter((notice) => new Date(notice.time).getTime() > seen).length;

    function toggle() {
        if (open) {
            setOpen(false);
            return;
        }
        setOpen(true);
        const now = Date.now();
        localStorage.setItem(`${SEEN_KEY}-${String(userId)}`, String(now));
        // o contador só desaparece depois de fechar, para se ver o que era novo
        window.setTimeout(() => setSeen(now), 0);
    }

    return (
        <div className="notifications">
            <button type="button" className="notification" onClick={toggle} aria-label={`Notificações${unread ? `: ${unread} novas` : ""}`} aria-expanded={open}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                    <path d="M13.7 21a2 2 0 0 1-3.4 0" />
                </svg>
                {unread > 0 && <span className="notifications__badge">{unread > 9 ? "9+" : unread}</span>}
            </button>
            {open && (
                <>
                    <div className="row-menu__scrim" onClick={() => setOpen(false)} />
                    <div className="notifications__panel" role="dialog" aria-label="Notificações">
                        <div className="notifications__head"><strong>Notificações</strong></div>
                        {error && <p className="empty-note">{error}</p>}
                        {!error && notices.length === 0 && <p className="empty-note">Sem notificações por agora.</p>}
                        {notices.map((notice) => (
                            <div className="notifications__item" key={notice.id}>
                                <p><strong>{notice.author}</strong> deixou uma nota no trabalho #{notice.workId}</p>
                                <span>{notice.content}</span>
                                <small>{relativeTime(notice.time)}</small>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
