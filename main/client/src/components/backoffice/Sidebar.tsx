import styles from "./Sidebar.module.css";

const navigation = [
  { label: "Visão geral", href: "/backoffice/dashboard/", icon: "overview" },
  { label: "Trabalhos", href: "/backoffice/trabalhos/", icon: "work" },
  { label: "Clientes", href: "/backoffice/clientes/", icon: "clients" },
  { label: "Funções", href: "/backoffice/funcoes/", icon: "roles" },
  { label: "Catálogos", href: "/backoffice/catalogos/", icon: "catalogs" },
];

function NavigationIcon({ name }: { name: string }) {
  const commonProps = {
    "aria-hidden": true,
    fill: "none",
    stroke: "currentColor",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    strokeWidth: 1.7,
    viewBox: "0 0 24 24",
  };

  switch (name) {
    case "overview":
      return (
        <svg {...commonProps}>
          <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
          <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
          <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
        </svg>
      );
    case "work":
      return (
        <svg {...commonProps}>
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M8 7V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M3 12h18m-11 0v2h4v-2" />
        </svg>
      );
    case "clients":
      return (
        <svg {...commonProps}>
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3 20v-1.5a6 6 0 0 1 12 0V20H3Zm12-15a3.5 3.5 0 0 1 0 6.8m2 3.2a5 5 0 0 1 4 4.9V20h-3" />
        </svg>
      );
    case "roles":
      return (
        <svg {...commonProps}>
          <path d="M12 3 19 6v5c0 4.5-2.8 8-7 10-4.2-2-7-5.5-7-10V6l7-3Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    default:
      return (
        <svg {...commonProps}>
          <path d="M4 5.5h16M4 12h16M4 18.5h16" />
          <circle cx="8" cy="5.5" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="16" cy="12" r="1.5" fill="currentColor" stroke="none" />
          <circle cx="10" cy="18.5" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      );
  }
}

export default function Sidebar({ email }: { email: string }) {
  return (
    <aside className={styles.sidebar}>
      <a className={styles.brand} href="/backoffice/dashboard/" aria-label="Lab Catarina Domingos - início">
        <img className={styles.brandLogo} src={`${import.meta.env.BASE_URL}logo.svg`} alt="Lab Catarina Domingos" />
      </a>

      <div className={styles.menuLabel}>MENU</div>
      <nav className={styles.navigation} aria-label="Navegação principal">
        {navigation.map((item) => (
          <a
            className={`${styles.navigationLink} ${window.location.pathname === item.href ? styles.active : ""}`}
            href={item.href}
            aria-current={window.location.pathname === item.href ? "page" : undefined}
            key={item.label}
          >
            <NavigationIcon name={item.icon} />
            <span>{item.label}</span>
          </a>
        ))}
      </nav>

      <div className={styles.footer}>
        <div className={styles.profile}>
          <span className={styles.avatar} aria-hidden="true">
            {email.slice(0, 2).toUpperCase()}
          </span>
          <span className={styles.profileCopy}>
            <strong>{email}</strong>
          </span>
        </div>
      </div>
    </aside>
  );
}
