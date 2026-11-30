"use client";

import { useEffect, useState } from "react";

function formatDashboardDate(date) {
  const parts = new Intl.DateTimeFormat("pt-PT", {
    day: "numeric",
    month: "long",
    timeZone: "Europe/Lisbon",
    year: "numeric",
  }).formatToParts(date);
  const day = parts.find((part) => part.type === "day")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const year = parts.find((part) => part.type === "year")?.value;

  if (!day || !month || !year) {
    throw new Error("Não foi possível formatar a data do dashboard.");
  }

  return `DIA ${day} · ${month.toLocaleUpperCase("pt-PT")} ${year}`;
}

export default function CurrentDate() {
  const [date, setDate] = useState(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setDate(formatDashboardDate(new Date()));
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  return <time className="ui-eyebrow">{date ?? "Data atual"}</time>;
}
