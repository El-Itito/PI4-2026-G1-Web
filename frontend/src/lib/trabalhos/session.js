"use client";

import { useAuth } from "@/services/auth";

/** Sem sessão (ou ainda a carregar): sem trabalhos nem permissões. */
const GUEST = { role: "Cliente", user: "" };

const cache = new WeakMap();

/** Perfil e utilizador autenticado (vêm do login na API). */
export function useSession() {
  const auth = useAuth();
  if (!auth) return GUEST;
  let session = cache.get(auth);
  if (!session) {
    session = { role: auth.role, user: auth.name, userId: auth.userId, email: auth.email };
    cache.set(auth, session);
  }
  return session;
}
