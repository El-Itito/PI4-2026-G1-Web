import { useContext, type FormEvent } from "react";
import { CSRFTokenContext } from "../contexts";

export default function LoginView() {
    const csrfToken = useContext(CSRFTokenContext);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const email = formData.get("email");
        const password = formData.get("password");
        const rememberMe = formData.get("remember") === "on";

        try {
            const response = await fetch("/backoffice/api/login/", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-CSRFToken": csrfToken,
                },
                body: JSON.stringify({ email, password, rememberMe }),
            });

            const data = await response.json();
            console.log(data);

            if (response.ok) {
                window.location.assign("/backoffice/");
            }
        } catch (error) {
            console.error("Login request failed:", error);
        }
    }

    return (
        <div className="login-page">
            <section className="login-visual">
                <div className="public-brand public-brand--light">
                    <img
                        className="public-brand__logo"
                        src={`${import.meta.env.BASE_URL}logo.svg`}
                        alt="Atelier Laboratório Digital"
                    />
                </div>
                <div className="login-visual__content">
                    <span className="public-kicker"><i /> ÁREA RESERVADA</span>
                    <h1>Produção, comunicação e consultas num só lugar.</h1>
                    <p>Acesso exclusivo para clientes e equipa do laboratório.</p>
                </div>
                <small>Atelier Laboratório Digital · Lisboa</small>
            </section>

            <section className="login-panel">
                <a className="login-back" href="/">← Voltar ao website</a>
                <form onSubmit={handleSubmit}>
                    <span className="eyebrow">BEM-VINDO</span>
                    <h2>Entrar na plataforma</h2>
                    <p>Utilize as credenciais fornecidas pelo laboratório.</p>

                    <div className="field">
                        <label className="field__label" htmlFor="email">Email</label>
                        <input
                            className="input"
                            type="email"
                            id="email"
                            name="email"
                            placeholder="nome@clinica.pt"
                            required
                        />
                    </div>

                    <div className="field">
                        <label className="field__label" htmlFor="password">Palavra-passe</label>
                        <input
                            className="input"
                            type="password"
                            id="password"
                            name="password"
                            placeholder="A sua palavra-passe"
                            required
                        />
                    </div>

                    <div className="login-options">
                        <label>
                            <input type="checkbox" name="remember" />
                            <span>Manter sessão iniciada</span>
                        </label>
                    </div>

                    <button className="button button--primary" type="submit">Entrar</button>

                    <div className="login-help">
                        <strong>Problemas com o acesso?</strong>
                        <p>Contacte o laboratório através de laboratorio@atelier.pt</p>
                    </div>
                </form>
            </section>
        </div>
    );
}
