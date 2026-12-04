/**
 * Termina a sessão: pede ao Django para a fechar e expira o cookie de sessão
 * (`sessionid` é httpOnly, por isso o JavaScript do browser não o consegue apagar).
 */
const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000/api";

export async function POST(request) {
  try {
    await fetch(`${API_URL}/logout`, {
      method: "POST",
      headers: { cookie: request.headers.get("cookie") ?? "" },
      cache: "no-store",
    });
  } catch {
    // mesmo sem o Django, o cookie é removido aqui
  }
  const headers = new Headers();
  headers.append("set-cookie", "sessionid=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax");
  headers.append("set-cookie", "token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax");
  return new Response(null, { status: 204, headers });
}
