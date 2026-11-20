"use client";

import { Suspense, use } from "react";
import TrabalhoDetalhe from "@/pages/admin/trabalhos/TrabalhoDetalhe";

function Detail({ params }) {
  const { id } = use(params);
  return <TrabalhoDetalhe id={decodeURIComponent(id)} />;
}

export default function TrabalhoDetalhePage({ params }) {
  return (
    <Suspense fallback={null}>
      <Detail params={params} />
    </Suspense>
  );
}
