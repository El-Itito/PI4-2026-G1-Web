
import { useContext } from "react";
import { CSRFTokenContext } from "../contexts";

export default function LoginView() {
    const csrfToken = useContext(CSRFTokenContext);

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const email = formData.get("email");
        const password = formData.get("password");

        const response = await fetch("/backoffice/api/login/", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-CSRFToken": csrfToken,
            },
            body: JSON.stringify({ email, password }),
        });

        const data = await response.json();
        console.log(data);
    }

    return (
        <div>
            <h1>Login</h1>
            <p>Welcome to the Login page!</p>

            <form onSubmit={handleSubmit}>
                <div>
                <label htmlFor="email">Email:</label>
                <input type="email" id="email" name="email" />
                </div>
                <div>
                <label htmlFor="password">Password:</label>
                <input type="password" id="password" name="password" />
                </div>
                <button type="submit">Login</button>
            </form>

        </div>
    );
}