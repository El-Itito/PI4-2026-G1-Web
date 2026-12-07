import { useContext } from "react";
import { LoginPage } from "../backoffice/FigmaApp";
import { CSRFTokenContext } from "../contexts";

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
