"use client";

import { useSyncExternalStore } from "react";

const listeners = new Set();
let timer = null;

function subscribe(listener) {
  listeners.add(listener);
  if (!timer) timer = setInterval(() => listeners.forEach((fn) => fn()), 30_000);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

// Estável dentro do mesmo minuto, para não provocar re-renders desnecessários.
const getSnapshot = () => Math.floor(Date.now() / 60_000) * 60_000;
const getServerSnapshot = () => null;

/** Hora atual (ms) atualizada a cada minuto; `null` no servidor. */
export function useNow() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
