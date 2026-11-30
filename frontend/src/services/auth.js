"use client";

import { useSyncExternalStore } from "react";
import { api, ApiError, UNAUTHORIZED_EVENT } from "./client";

/**
 * Sessão do utilizador autenticado.
 *
 * O token vive num cookie httpOnly (gerido pelo proxy). Aqui guardamos apenas
 * os dados públicos do utilizador, para o frontend saber quem é e o que pode ver.
 */
const STORAGE_KEY = "lcd:auth";

const ROLE_BY_ACCOUNT_TYPE = {
  admin: "Administrador",
  worker: "Colaborador",
  client: "Cliente",
};

const listeners = new Set();
let current; // undefined = ainda não lido; null = sem sessão

function read() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.role && parsed.userId !== undefined ? parsed : null;
  } catch {
    return null;
  }
}

function emit() {
  listeners.forEach((listener) => listener());
}

function write(value) {
  current = value;
  try {
    if (value) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // sem armazenamento: a sessão fica só em memória
  }
  emit();
}

function subscribe(listener) {
  listeners.add(listener);
  const onStorage = (event) => {
    if (event.key === STORAGE_KEY) {
      current = read();
      emit();
    }
  };
  const onUnauthorized = () => write(null);
  window.addEventListener("storage", onStorage);
  window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  };
}

function getSnapshot() {
  if (current === undefined) current = read();
  return current;
}

// No servidor (e na hidratação) ainda não sabemos se há sessão.
const getServerSnapshot = () => undefined;

/** `undefined` enquanto carrega, `null` sem sessão, ou o utilizador. */
export function useAuth() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

function toAuthUser(user) {
  const role = ROLE_BY_ACCOUNT_TYPE[user.accountType];
  return {
    userId: user.userId ?? user.id,
    name: user.name ?? user.email,
    email: user.email,
    accountType: user.accountType,
    role,
  };
}

/** A resposta de /tokens pode já trazer o utilizador; se não, procura-o em /users. */
async function resolveUser(result, email) {
  const candidate = result && typeof result === "object" ? (result.user ?? result) : null;
  if (candidate && candidate.accountType) return candidate;

  const users = await api("/users");
  const wanted = email.trim().toLowerCase();
  const found = Array.isArray(users)
    ? users.find((user) => String(user.email).toLowerCase() === wanted)
    : null;
  if (!found) {
    throw new ApiError(404, "Não foi possível obter os dados do utilizador.");
  }
  return found;
}

export async function logout() {
  try {
    await fetch("/api/logout", { method: "POST", credentials: "same-origin" });
  } catch {
    // mesmo sem rede, termina a sessão no frontend
  }
  write(null);
}

export async function login(email, password) {
  const result = await api("/tokens", { method: "POST", body: { email: email.trim(), password } });

  let user;
  try {
    user = await resolveUser(result, email);
  } catch (error) {
    await logout();
    throw error;
  }

  if (user.accountStatus && user.accountStatus !== "active") {
    await logout();
    throw new ApiError(
      403,
      user.accountStatus === "verification"
        ? "A conta ainda está por verificar. Contacte o laboratório."
        : "A conta está inativa. Contacte o laboratório.",
    );
  }
  if (!ROLE_BY_ACCOUNT_TYPE[user.accountType]) {
    await logout();
    throw new ApiError(403, "Tipo de conta desconhecido.");
  }

  const authUser = toAuthUser(user);
  write(authUser);
  return authUser;
}
