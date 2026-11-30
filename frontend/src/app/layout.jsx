import { Suspense } from "react";
import AppLayout from "@/layout/AppLayout";
import "@/styles/globals.css";

export const metadata = {
  title: "Lab Catarina Domingos | BackOffice",
  description: "BackOffice do laboratório de prótese dentária Lab Catarina Domingos.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-PT">
      <body>
        <Suspense fallback={null}>
          <AppLayout>{children}</AppLayout>
        </Suspense>
      </body>
    </html>
  );
}
