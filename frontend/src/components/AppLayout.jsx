import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/services/auth";
import { clearTrabalhos, dismissSyncNotice, refreshTrabalhos, useSyncNotice, useTrabalhosStatus } from "@/lib/trabalhos/store";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import styles from "./AppLayout.module.css";

const PUBLIC_ROUTES = ["/login"];

export default function AppLayout({ children }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const auth = useAuth();
  const isPublic = PUBLIC_ROUTES.includes(pathname ?? "");
  const load = useTrabalhosStatus();
  const notice = useSyncNotice();

  // Depois do login carrega os dados da API; ao sair, esquece-os.
  useEffect(() => {
    if (auth) refreshTrabalhos();
    else if (auth === null) clearTrabalhos();
  }, [auth]);

  useEffect(() => {
    if (auth === null && !isPublic) navigate("/login", { replace: true });
    if (auth && pathname === "/login") navigate("/", { replace: true });
  }, [auth, isPublic, pathname, navigate]);

  // A página de login ocupa o ecrã todo, sem menu.
  if (isPublic) return <>{children}</>;

  // `undefined` = a ler a sessão; `null` = a redirecionar para o login.
  if (!auth) return null;

  return (
    <div className={styles.layout}>
      <Sidebar />
      <div className={styles.workspace}>
        <Topbar />
        <main className={styles.content}>
          {load.status === "error" && (
            <div className={styles.bannerError} role="alert">
              <span>Não foi possível carregar os dados da API: {load.error}</span>
              <button type="button" onClick={() => refreshTrabalhos()}>
                Tentar novamente
              </button>
            </div>
          )}
          {notice && (
            <div className={styles.bannerError} role="alert">
              <span>Não foi possível guardar: {notice}</span>
              <button type="button" onClick={dismissSyncNotice}>
                Fechar
              </button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
