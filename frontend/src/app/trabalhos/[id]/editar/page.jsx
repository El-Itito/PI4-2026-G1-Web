"use client";

import { Suspense, use } from "react";
import TrabalhoForm from "@/pages/admin/trabalhos/TrabalhoForm";

function Edit({ params }) {
  const { id } = use(params);
  return <TrabalhoForm orderId={decodeURIComponent(id)} />;
}

export default function EditarTrabalhoPage({ params }) {
  return (
    <Suspense fallback={null}>
      <Edit params={params} />
    </Suspense>
  );
}
