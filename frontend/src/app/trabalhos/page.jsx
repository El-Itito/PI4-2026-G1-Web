"use client";

import { Suspense } from "react";
import Trabalhos from "@/pages/admin/trabalhos/Trabalhos";

export default function TrabalhosPage() {
  return (
    <Suspense fallback={null}>
      <Trabalhos />
    </Suspense>
  );
}
