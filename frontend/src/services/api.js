/**
 * Cliente HTTP da API do laboratório.
 *
 * Todos os pedidos vão para `/api/...` (proxy do Next.js), que acrescenta o
 * cookie de sessão e reencaminha para a API real.
 */
export const UNAUTHORIZED_EVENT = "lcd:unauthorized";

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

function messageFrom(status, data) {
  if (data && typeof data === "object") {
    if (typeof data.message === "string") return data.message;
    if (typeof data.error === "string") return data.error;
  }
  if (typeof data === "string" && data.trim() && data.length < 200) return data;
  if (status === 401) return "A sessão terminou. Inicie sessão novamente.";
  if (status === 403) return "Não tem permissão para esta ação.";
  if (status === 404) return "Não encontrado.";
  return `Erro ${status} ao contactar a API.`;
}

/**
 * Faz um pedido à API. Devolve o JSON da resposta (ou `null` se vier vazia) e
 * lança `ApiError` quando o estado não é 2xx.
 */
export async function api(path, { method = "GET", body, signal } = {}) {
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const hasBody = body !== undefined;
  const response = await fetch(`/api${path}`, {
    method,
    headers: hasBody && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: hasBody ? (isForm ? body : JSON.stringify(body)) : undefined,
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }

  if (!response.ok) {
    // Um 401 fora do login significa que a sessão expirou.
    if (response.status === 401 && path !== "/tokens" && typeof window !== "undefined") {
      window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    throw new ApiError(response.status, messageFrom(response.status, data), data);
  }
  return data;
}
