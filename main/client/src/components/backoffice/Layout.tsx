import type { ReactNode } from "react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import layout from "./AppLayout.module.css";
import "./backoffice.css";

/** Menu lateral e barra de cima, iguais em todas as páginas do BackOffice. */
export default function Layout({ email, children }: { email: string; children: ReactNode }) {
  return (
    <div className={`bo ${layout.layout}`}>
      <Sidebar email={email} />
      <div className={layout.workspace}>
        <Topbar />
        <main className={layout.content}>{children}</main>
      </div>
    </div>
  );
}
