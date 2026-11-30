/**
 * Termina a sessão. O cookie `token` é httpOnly, por isso o JavaScript do
 * browser não o consegue apagar: é este servidor que o expira.
 */
export async function POST() {
  const headers = new Headers();
  headers.append("set-cookie", "token=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax");
  return new Response(null, { status: 204, headers });
}
