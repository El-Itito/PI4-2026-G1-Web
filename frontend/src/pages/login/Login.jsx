import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { login } from "@/services/auth";
import "./Login.css";

function friendlyError(error) {
  if (error?.status === 404 || error?.status === 401) return "Email ou palavra-passe inválidos.";
  return error?.message || "Não foi possível iniciar sessão.";
}

export default function Login() {
  const navigate = useNavigate();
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

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitted(true);
    setError("");
    if (!email.trim() || !password) return;
    setLoading(true);
    try {
      await login(email, password);
      navigate("/", { replace: true });
    } catch (caught) {
      setError(friendlyError(caught));
      setLoading(false);
    }
  };

  return (
    <div className="lg-page">
      <section className="lg-visual" aria-hidden="true">
        <span className="lg-monogram">LCD</span>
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
