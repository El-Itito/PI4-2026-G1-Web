import { useEffect, useState, type ReactNode } from "react";
import Cookies from "js-cookie";
import CatalogsTab from "../components/CatalogsTab";
import ClientsTab from "../components/ClientsTab";
import CollaboratorsTab from "../components/CollaboratorsTab";
import Dashboard from "../components/Dashboard";
import WorksTab from "../components/WorksTab";
import Topbar from "../components/Topbar";
import SidebarProfile from "../components/SidebarProfile";

interface JwtPayload {
    exp?: unknown;
    account_type?: unknown;
    user?: unknown;
}

interface UserPermission {
    permission?: unknown;
    canRead?: unknown;
}

interface BackofficeTab {
    id: string;
    label: string;
    permission: string;
    component?: ReactNode;
}

const tabs: BackofficeTab[] = [
    {
        id: "catalogs",
        label: "Catálogos",
        permission: "Catálogos",
        component: <CatalogsTab />,
    },
    {
        id: "clients",
        label: "Clientes",
        permission: "Clientes",
        component: <ClientsTab />,
    },
    {
        id: "collaborators",
        label: "Colaboradores",
        permission: "Colaboradores",
        component: <CollaboratorsTab />,
    },
    {
        id: "works",
        label: "Trabalhos",
        permission: "Trabalhos",
    },
];

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getPermissionRecords(data: unknown): UserPermission[] {
    if (Array.isArray(data)) {
        return data.filter(isRecord);
    }

    if (!isRecord(data)) {
        return [];
    }

    if ("permission" in data) {
        return [data];
    }

    for (const key of ["permissions", "data", "result"]) {
        const nested = data[key];
        if (Array.isArray(nested)) {
            return nested.filter(isRecord);
        }
    }

    return [];
}

function getUnexpiredJwtPayload(token: string | undefined): JwtPayload | null {
    if (!token) {
        return null;
    }

    const parts = token.split(".");
    if (parts.length !== 3) {
        return null;
    }

    try {
        const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        const paddedBase64 = base64.padEnd(
            base64.length + ((4 - (base64.length % 4)) % 4),
            "=",
        );
        const payload = JSON.parse(
            new TextDecoder().decode(
                Uint8Array.from(atob(paddedBase64), (character) =>
                    character.charCodeAt(0),
                ),
            ),
        ) as JwtPayload;

        return (
            typeof payload.exp === "number" &&
            Number.isFinite(payload.exp) &&
            payload.exp * 1000 > Date.now()
        ) ? payload : null;
    } catch {
        return null;
    }
}

export default function BackofficeView() {
    const [activeTab, setActiveTab] = useState("dashboard");
    const [readablePermissions, setReadablePermissions] = useState<Set<string>>(
        () => new Set(),
    );
    const payload = getUnexpiredJwtPayload(Cookies.get("token"));
    const hasValidSession = payload !== null;
    const userId = payload?.user;

    useEffect(() => {
        if (!hasValidSession) {
            window.location.replace("/backoffice/login");
        }
    }, [hasValidSession]);

    useEffect(() => {
        if (!hasValidSession) {
            return;
        }

        setReadablePermissions(new Set());

        if (
            (typeof userId !== "string" && typeof userId !== "number") ||
            !String(userId).trim()
        ) {
            console.error("Cannot fetch permissions: user ID is missing from the token.");
            return;
        }

        const controller = new AbortController();

        async function fetchPermissions() {
            try {
                const response = await fetch(
                    `/backoffice/api/permissions/${encodeURIComponent(String(userId))}/`,
                    { signal: controller.signal },
                );

                if (!response.ok) {
                    throw new Error(`Permissions request failed (${response.status}).`);
                }

                const data: unknown = await response.json();
                const permissions = getPermissionRecords(data).flatMap(
                    ({ permission, canRead }) =>
                        canRead === true && typeof permission === "string"
                            ? [permission]
                            : [],
                );
                setReadablePermissions(new Set(permissions));
            } catch (error) {
                if (!controller.signal.aborted) {
                    setReadablePermissions(new Set());
                    console.error("Permissions request failed:", error);
                }
            }
        }

        void fetchPermissions();
        return () => controller.abort();
    }, [hasValidSession, userId]);

    if (!payload) {
        return <p>A verificar a sessão…</p>;
    }

    const visibleTabs = tabs.filter(
        (tab) => readablePermissions.has(tab.permission),
    );
    const selectedTab = activeTab === "dashboard"
        ? undefined
        : visibleTabs.find((tab) => tab.id === activeTab);
    const displayedTabId = selectedTab ? selectedTab.id : "dashboard";
    const content = selectedTab
        ? selectedTab.id === "works"
            ? <WorksTab accountType={payload.account_type} userId={payload.user} />
            : selectedTab.component
        : <Dashboard accountType={payload.account_type} userId={payload.user} />;

    return (
        <main className="app-shell">
            <aside className="sidebar">
                <a
                    className="brand"
                    href="/backoffice/"
                    aria-label="Início"
                    onClick={(event) => {
                        event.preventDefault();
                        setActiveTab("dashboard");
                    }}
                >
                    <img className="brand__logo" src={`${import.meta.env.BASE_URL}logo.svg`} alt="Logotipo" />
                </a>
                <nav className="nav" aria-label="Navegação principal">
                    <span className="nav__eyebrow">MENU</span>
                    <button
                        className={`nav__item ${displayedTabId === "dashboard" ? "is-active" : ""}`}
                        aria-pressed={displayedTabId === "dashboard"}
                        onClick={() => setActiveTab("dashboard")}
                        type="button"
                    >
                        <span className="nav__dot" />
                        Visão geral
                    </button>
                    {visibleTabs.map(({ id, label }) => (
                        <button
                            className={`nav__item ${displayedTabId === id ? "is-active" : ""}`}
                            aria-pressed={displayedTabId === id}
                            key={id}
                            onClick={() => setActiveTab(id)}
                            type="button"
                        >
                            <span className="nav__dot" />
                            {label}
                        </button>
                    ))}
                </nav>
                <div className="sidebar__footer">
                    <div className="support-card">
                        <span className="support-card__icon">?</span>
                        <strong>Precisa de ajuda?</strong>
                        <small>Consulte o guia da plataforma</small>
                    </div>
                    <SidebarProfile userId={userId} />
                </div>
            </aside>
            <section className="workspace">
                <Topbar userId={userId} onHome={() => setActiveTab("dashboard")} />
                <div className="content">{content}</div>
            </section>
        </main>
    );
}