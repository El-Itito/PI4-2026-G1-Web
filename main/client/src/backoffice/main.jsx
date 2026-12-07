import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
// O estilo geral vem primeiro, para os estilos de cada página o poderem alterar
import "./index.css";
import App from "./App";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter basename="/backoffice">
      <App />
    </BrowserRouter>
  </StrictMode>,
);
