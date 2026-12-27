import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ command, mode }) => ({
  define: {
    __LOCAL_DEMO_PASSWORD__: command === "serve" && mode === "development" &&
      !process.env.RAILWAY_ENVIRONMENT_ID && !process.env.MEMENTO_API_ORIGIN
      ? JSON.stringify(loadEnv(mode, process.cwd(), "LOCAL_DEMO_").LOCAL_DEMO_PASSWORD) ?? "undefined"
      : "undefined",
  },
  plugins: [react(), tailwindcss(), {
    name: "local-demo-guard",
    configResolved(config) {
      if (config.define?.__LOCAL_DEMO_PASSWORD__ !== "undefined" &&
          ![undefined, false, "localhost", "127.0.0.1", "::1"].includes(config.server.host)) {
        throw new Error("Disable demo accounts before serving the site on a network.");
      }
    },
  }],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: {
    proxy: { "/api": process.env.MEMENTO_API_ORIGIN ?? "http://127.0.0.1:3000" },
  },
 }));
