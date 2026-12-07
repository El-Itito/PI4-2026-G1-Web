import styles from "./Topbar.module.css";

export default function Topbar() {
  return (
    <header className={styles.topbar}>
      <div className={styles.status}>
        <span className={styles.statusDot} aria-hidden="true" />
        <span>Dados de exemplo</span>
      </div>
      <div className={styles.controls}>
        <a className={styles.logout} href="/backoffice/sair/" style={{ display: "inline-flex", alignItems: "center" }}>
          Terminar sessão
        </a>
      </div>
    </header>
  );
}
