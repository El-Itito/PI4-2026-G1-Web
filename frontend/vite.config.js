import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Os pedidos para /api/... são reencaminhados para o Django.
const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000";
const server = {
  port: 3100,
  proxy: { "/api": { target: API_URL, changeOrigin: true } },
};

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server,
  preview: server,
});
