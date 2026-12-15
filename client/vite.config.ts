import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@shared": path.resolve(root, "../shared"),
    },
  },
  server: {
    port: 5173,
    fs: {
      allow: [root, path.resolve(root, "../shared")],
    },
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
        // Les recherches Overpass + scrape peuvent dépasser 60s
        timeout: 300_000,
        proxyTimeout: 300_000,
      },
    },
  },
});
