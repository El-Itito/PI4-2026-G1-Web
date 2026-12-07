import { useContext, useState } from "react";
import { PublicBrand, Button, Field } from "../backoffice/componentes";
import { CSRFTokenContext } from "../contexts";

function LoginPage({ onBack, onLogin }: { onBack: () => void; onLogin: (email: string, password: string) => Promise<string> }) {
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"login" | "recover" | "email-sent" | "reset" | "reset-success">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const returnToLogin = () => {
    setMode("login");
    setSubmitted(false);
    setPassword("");
    setNewPassword("");
    setConfirmPassword("");
  };
  const handleBack = () => {
    if (mode === "login") onBack();
    else returnToLogin();
  };
  return (
    <div className="login-page">
      <section className="login-visual">
        <PublicBrand light />
        <div className="login-visual__content">
          <span className="public-kicker"><i /> {mode === "login" ? "ÁREA RESERVADA" : "ACESSO SEGURO"}</span>
          <h1>{mode === "login" ? "Produção, comunicação e consultas num só lugar." : "Recupere o acesso à sua conta com segurança."}</h1>
          <p>{mode === "login" ? "Acesso exclusivo para clientes e equipa do laboratório." : "Um processo simples para proteger os dados do laboratório e dos seus clientes."}</p>
        </div>
        <small>Atelier Laboratório Digital · Lisboa</small>
      </section>
      <section className="login-panel">
        <button className="login-back" onClick={handleBack}>← {mode === "login" ? "Voltar ao website" : "Voltar ao login"}</button>
        {mode === "login" && (
          <form onSubmit={async (event) => {
            event.preventDefault();
            setSubmitted(true);
            setLoginError("");
            if (!email.trim() || !password.trim()) return;
            setLoading(true);
            setLoginError(await onLogin(email, password));
            setLoading(false);
          }}>
            <span className="eyebrow">BEM-VINDO</span><h2>Entrar na plataforma</h2><p>Utilize as credenciais fornecidas pelo laboratório.</p>
            <Field label="Email" type="email" value={email} onChange={setEmail} placeholder="nome@clinica.pt" error={submitted && !email.trim() ? "Indique o seu email." : undefined} />
            <Field label="Palavra-passe" type="password" value={password} onChange={setPassword} placeholder="A sua palavra-passe" error={submitted && !password.trim() ? "Indique a sua palavra-passe." : undefined} />
            <div className="login-options"><label><input type="checkbox" /><span>Manter sessão iniciada</span></label><button type="button" onClick={() => { setMode("recover"); setSubmitted(false); }}>Recuperar palavra-passe</button></div>
            {loginError && <p className="field__error" role="alert">{loginError}</p>}
            <Button type="submit">{loading ? "A entrar…" : "Entrar"}</Button>
            <div className="login-help"><strong>Problemas com o acesso?</strong><p>Contacte o laboratório através de <button type="button" onClick={onBack}>laboratorio@atelier.pt</button>.</p></div>
          </form>
        )}
        {mode === "recover" && (
          <form onSubmit={(event) => { event.preventDefault(); setSubmitted(true); if (email.trim()) { setMode("email-sent"); setSubmitted(false); } }}>
            <span className="eyebrow">RECUPERAR ACESSO</span><h2>Recuperar palavra-passe</h2><p>Indique o email associado à sua conta. Enviaremos as instruções para definir uma nova palavra-passe.</p>
            <Field label="Email da conta" type="email" value={email} onChange={setEmail} placeholder="nome@clinica.pt" error={submitted && !email.trim() ? "Indique o email associado à conta." : undefined} />
            <Button type="submit">Enviar instruções</Button>
            <button type="button" className="login-secondary-link" onClick={returnToLogin}>Já se lembra? Voltar ao login</button>
          </form>
        )}
        {mode === "email-sent" && (
          <div className="login-status">
            <span className="login-status__icon">✓</span>
            <span className="eyebrow">EMAIL ENVIADO</span><h2>Consulte a sua caixa de entrada</h2>
            <p>Se existir uma conta associada a <strong>{email}</strong>, receberá uma ligação válida durante 30 minutos.</p>
            <div className="login-status__notice"><strong>Protótipo de demonstração</strong><span>Utilize o botão abaixo para simular a abertura da ligação recebida por email.</span></div>
            <Button onClick={() => setMode("reset")}>Definir nova palavra-passe</Button>
            <button type="button" className="login-secondary-link" onClick={() => setMode("recover")}>Reenviar para outro email</button>
          </div>
        )}
        {mode === "reset" && (
          <form onSubmit={(event) => {
            event.preventDefault();
            setSubmitted(true);
            if (newPassword.length >= 8 && /\d/.test(newPassword) && newPassword === confirmPassword) {
              setMode("reset-success");
              setSubmitted(false);
            }
          }}>
            <span className="eyebrow">NOVA CREDENCIAL</span><h2>Definir nova palavra-passe</h2><p>Escolha uma palavra-passe diferente da utilizada anteriormente.</p>
            <Field label="Nova palavra-passe" type="password" value={newPassword} onChange={setNewPassword} placeholder="Mínimo de 8 caracteres" error={submitted && (newPassword.length < 8 || !/\d/.test(newPassword)) ? "Use pelo menos 8 caracteres e um número." : undefined} />
            <Field label="Confirmar palavra-passe" type="password" value={confirmPassword} onChange={setConfirmPassword} placeholder="Repita a nova palavra-passe" error={submitted && newPassword !== confirmPassword ? "As palavras-passe não coincidem." : undefined} />
            <div className="password-rules">
              <span className={newPassword.length >= 8 ? "is-valid" : ""}>Pelo menos 8 caracteres</span>
              <span className={/\d/.test(newPassword) ? "is-valid" : ""}>Pelo menos um número</span>
              <span className={newPassword.length > 0 && newPassword === confirmPassword ? "is-valid" : ""}>As palavras-passe coincidem</span>
            </div>
            <Button type="submit">Alterar palavra-passe</Button>
          </form>
        )}
        {mode === "reset-success" && (
          <div className="login-status">
            <span className="login-status__icon">✓</span>
            <span className="eyebrow">ACESSO ATUALIZADO</span><h2>Palavra-passe alterada</h2>
            <p>A sua nova palavra-passe já está ativa. Pode utilizá-la para entrar na plataforma.</p>
            <Button onClick={returnToLogin}>Voltar ao login</Button>
          </div>
        )}
      </section>
    </div>
  );
}

export default function LoginView() {
  const csrfToken = useContext(CSRFTokenContext);

  // Devolve a mensagem de erro; se correr bem, abre o BackOffice
  const login = async (email: string, password: string) => {
    try {
      const response = await fetch("/backoffice/api/login/", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRFToken": csrfToken },
        body: JSON.stringify({ email, password }),
      });
      if (response.ok) {
        window.location.assign("/backoffice/dashboard/");
        return "";
      }
      if (response.status === 401 || response.status === 404) return "Email ou palavra-passe inválidos.";
    } catch {
      // sem ligação ao servidor: mostra a mensagem geral
    }
    return "Não foi possível iniciar sessão.";
  };

  return <LoginPage onBack={() => window.location.assign("/")} onLogin={login} />;
}
