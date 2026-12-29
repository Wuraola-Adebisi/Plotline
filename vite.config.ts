import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";
import { apiPlugin } from "./server/vite-plugin.ts";

export default defineConfig(({ mode }) => {
  // Gives the local API the same .env file the site uses.
  Object.assign(process.env, { ...loadEnv(mode, process.cwd(), ["PLOTLINE_", "TURSO_"]), ...process.env });
  return { plugins: [react(), tailwindcss(), apiPlugin()] };
});
