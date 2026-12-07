import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";

// https://vitejs.dev/config/
export default defineConfig({
  base: "/static/",
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src/backoffice", import.meta.url)) },
  },
  build: {
    manifest: true,
    rollupOptions: {
      // página inicial do site e BackOffice
      input: ["/src/main.tsx", "/src/backoffice/main.jsx"],
    },
  },
  plugins: [react()],
});
