"use client";

import { useAuth } from "@/lib/api/auth";
import type { Session } from "./types";

/** Sem sessão (ou ainda a carregar): sem trabalhos nem permissões. */
const GUEST: Session = { role: "Cliente", user: "" };

const cache = new WeakMap<object, Session>();

/** Perfil e utilizador autenticado (vêm do login na API). */
export function useSession(): Session {
  const auth = useAuth();
  if (!auth) return GUEST;
  let session = cache.get(auth);
  if (!session) {
    session = { role: auth.role, user: auth.name, userId: auth.userId, email: auth.email };
    cache.set(auth, session);
  }
  return session;
}
