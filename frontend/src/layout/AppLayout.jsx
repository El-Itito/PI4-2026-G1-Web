import { Suspense } from "react";
import Sidebar from "../components/sidebar/Sidebar";
import Topbar from "../components/topbar/Topbar";
import styles from "./AppLayout.module.css";

export default function AppLayout({ children }) {
  return (
    <div className={styles.layout}>
      <Suspense fallback={null}>
        <Sidebar />
      </Suspense>
      <div className={styles.workspace}>
        <Topbar />
        <main className={styles.content}>{children}</main>
      </div>
    </div>
  );
}
