import { useContext, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { CSRFTokenContext } from "../contexts";
import "./Login.css";

export default function LoginView() {
  const csrfToken = useContext(CSRFTokenContext);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState("");

  // A API está num alojamento gratuito que adormece: avisa se demorar.
  useEffect(() => {
    if (!loading) return undefined;
    const timer = window.setTimeout(() => setSlow(true), 4000);
    return () => {
      window.clearTimeout(timer);
      setSlow(false);
    };
  }, [loading]);

  const emailError = submitted && !email.trim() ? "Indique o seu email." : "";
  const passwordError = submitted && !password ? "Indique a sua palavra-passe." : "";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    setError("");
    if (!email.trim() || !password) return;
    setLoading(true);
    try {
      const response = await fetch("/backoffice/api/login/", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken },
        body: JSON.stringify({ email, password }),
      });
      if (response.ok) {
        window.location.assign("/backoffice/dashboard/");
        return;
      }
      setError(
        response.status === 401 || response.status === 404
          ? "Email ou palavra-passe inválidos."
          : "Não foi possível iniciar sessão.",
      );
    } catch {
      setError("Não foi possível iniciar sessão.");
    }
    setLoading(false);
  };

  return (
    <div className="lg-page">
      <section className="lg-visual" aria-hidden="true">
        <img className="lg-logo" src={`${import.meta.env.BASE_URL}logo.svg`} alt="" />
        <div>
          <span className="lg-eyebrow">BACKOFFICE</span>
          <h1>Lab Catarina Domingos</h1>
          <p>Gestão de trabalhos, clientes e produção do laboratório de prótese dentária.</p>
        </div>
      </section>

      <section className="lg-panel">
        <form className="lg-form" onSubmit={handleSubmit} noValidate>
          <span className="lg-eyebrow">BEM-VINDO</span>
          <h2>Entrar na plataforma</h2>
          <p className="lg-intro">Utilize as credenciais fornecidas pelo laboratório.</p>

          <label className="lg-field">
            <span>Email</span>
            <input
              type="email"
              autoComplete="username"
              value={email}
              placeholder="nome@clinica.pt"
              aria-invalid={Boolean(emailError)}
              disabled={loading}
              onChange={(event) => setEmail(event.target.value)}
            />
            {emailError && <small role="alert">{emailError}</small>}
          </label>

          <label className="lg-field">
            <span>Palavra-passe</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              placeholder="A sua palavra-passe"
              aria-invalid={Boolean(passwordError)}
              disabled={loading}
              onChange={(event) => setPassword(event.target.value)}
            />
            {passwordError && <small role="alert">{passwordError}</small>}
          </label>

          {error && (
            <p className="lg-error" role="alert">
              {error}
            </p>
          )}

          <button className="lg-submit" type="submit" disabled={loading}>
            {loading ? "A entrar…" : "Entrar"}
          </button>

          {slow && (
            <p className="lg-hint" role="status">
              O servidor está a acordar. Na primeira utilização pode demorar até um minuto.
            </p>
          )}
        </form>
      </section>
    </div>
  );
}
