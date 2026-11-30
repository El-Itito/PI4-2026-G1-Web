"use client";

import { Suspense, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/api/auth";
import { clearTrabalhos, refreshTrabalhos, useTrabalhosStatus } from "@/lib/trabalhos/store";
import Sidebar from "../components/sidebar/Sidebar";
import Topbar from "../components/topbar/Topbar";
import styles from "./AppLayout.module.css";

const PUBLIC_ROUTES = ["/login"];

export default function AppLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const auth = useAuth();
  const isPublic = PUBLIC_ROUTES.includes(pathname ?? "");
  const load = useTrabalhosStatus();

  // Depois do login carrega os dados da API; ao sair, esquece-os.
  useEffect(() => {
    if (auth) refreshTrabalhos();
    else if (auth === null) clearTrabalhos();
  }, [auth]);

  useEffect(() => {
    if (auth === null && !isPublic) router.replace("/login");
    if (auth && pathname === "/login") router.replace("/");
  }, [auth, isPublic, pathname, router]);

  // A página de login ocupa o ecrã todo, sem menu.
  if (isPublic) return <>{children}</>;

  // `undefined` = a ler a sessão; `null` = a redirecionar para o login.
  // A página continua a ser desenhada (escondida): o Next.js exige que o
  // layout desenhe sempre os filhos.
  if (!auth) return <div hidden>{children}</div>;

  return (
    <div className={styles.layout}>
      <Suspense fallback={null}>
        <Sidebar />
      </Suspense>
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
          {load.status === "ready" && (
            <div className={styles.bannerInfo} role="status">
              Dados lidos da API. As alterações feitas nesta fase ainda não são guardadas e desaparecem ao recarregar.
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
