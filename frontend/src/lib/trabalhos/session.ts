"use client";

import { useSyncExternalStore } from "react";
import { sessionUsers } from "./catalog";
import { useTrabalhos } from "./store";
import type { Role, Session } from "./types";

const KEY = "lcd:role";
const roles: Role[] = ["Administrador", "Colaborador", "Cliente"];
const listeners = new Set<() => void>();
const cache = new Map<string, Session>();

/** O perfil "Cliente" simulado corresponde sempre a este cliente (pelo id, não pelo nome). */
const DEMO_CLIENT_ID = "CLI-001";

function sessionFor(role: Role, user: string = sessionUsers[role]): Session {
  const key = `${role}|${user}`;
  let value = cache.get(key);
  if (!value) {
    value = { role, user };
    cache.set(key, value);
  }
  return value;
}

function read(): Role {
  try {
    const stored = window.localStorage.getItem(KEY) as Role | null;
    if (stored && roles.includes(stored)) return stored;
  } catch {
    // sem armazenamento
  }
  return "Administrador";
}

let current: Role | null = null;

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) {
      current = read();
      listeners.forEach((fn) => fn());
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const getSnapshot = (): Role => (current ??= read());
const getServerSnapshot = (): Role => "Administrador";

/** Perfil ativo ("Ver como") e respetivo utilizador. */
export function useSession(): Session {
  const role = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const data = useTrabalhos();
  if (role === "Cliente") {
    const client = data?.clients.find((item) => item.id === DEMO_CLIENT_ID);
    if (client) return sessionFor(role, client.name);
  }
  return sessionFor(role);
}

export function setRole(role: Role) {
  current = role;
  try {
    window.localStorage.setItem(KEY, role);
  } catch {
    // ignora
  }
  listeners.forEach((fn) => fn());
}

export const allRoles = roles;
