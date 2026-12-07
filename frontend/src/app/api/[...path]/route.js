/**
 * Proxy para a API do laboratório (Django, em backend/).
 *
 * O browser não consegue chamar a API diretamente (não envia cabeçalhos CORS e
 * o cookie de sessão é de outro site). Por isso o frontend fala só com este
 * servidor (`/api/...`), que reencaminha o pedido e devolve a resposta.
 */
const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000/api";

// O alojamento gratuito pode demorar até ~1 minuto a "acordar".
const TIMEOUT_MS = 90_000;

const FORWARDED_REQUEST_HEADERS = ["content-type", "accept", "cookie"];

/**
 * Torna um Set-Cookie da API utilizável em localhost / no domínio do frontend:
 * remove `Domain` e `SameSite`, e `Secure` quando o site corre em http.
 */
function normaliseCookie(cookie, isHttps) {
  const parts = cookie
    .split(";")
    .map((part) => part.trim())
    .filter(Boolean)
    .filter((part) => {
      if (/^domain=/i.test(part)) return false;
      if (/^samesite=/i.test(part)) return false;
      if (!isHttps && /^secure$/i.test(part)) return false;
      return true;
    });
  if (!parts.some((part) => /^path=/i.test(part))) parts.push("Path=/");
  parts.push("SameSite=Lax");
  return parts.join("; ");
}

async function proxy(request, { params }) {
  const { path } = await params;
  const url = new URL(request.url);
  const target = `${API_URL}/${path.map(encodeURIComponent).join("/")}${url.search}`;

  const headers = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const hasBody = request.method !== "GET" && request.method !== "HEAD";

  let upstream;
  try {
    upstream = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    return Response.json(
      {
        message: timedOut
          ? "A API demorou demasiado a responder. Tente novamente dentro de instantes."
          : "Não foi possível contactar a API.",
      },
      { status: timedOut ? 504 : 502 },
    );
  }

  const isHttps = url.protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
  const responseHeaders = new Headers();
  const contentType = upstream.headers.get("content-type");
  if (contentType) responseHeaders.set("content-type", contentType);
  const disposition = upstream.headers.get("content-disposition");
  if (disposition) responseHeaders.set("content-disposition", disposition);
  for (const cookie of upstream.headers.getSetCookie()) {
    responseHeaders.append("set-cookie", normaliseCookie(cookie, isHttps));
  }

  const noBody = upstream.status === 204 || upstream.status === 304;
  return new Response(noBody ? null : upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
