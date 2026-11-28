import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import fs from "node:fs";
import path from "node:path";

const API = "http://127.0.0.1:5178";

function copyWordData(local: boolean): Plugin {
  return {
    name: "kotoba-copy-word-data",
    apply: "build",
    closeBundle() {
      if (!local) return;
      const target = path.resolve(import.meta.dirname, "dist", "data");
      fs.mkdirSync(target, { recursive: true });
      fs.copyFileSync(path.resolve(import.meta.dirname, "data", "jlpt.json"), path.join(target, "jlpt.json"));
    },
  };
}

export default defineConfig(({ mode }) => {
  const local = mode === "desktop" || mode === "android" || mode === "web";
  return {
    // Server build uses absolute paths (BrowserRouter); packaged builds use
    // relative paths + HashRouter so they run from file-like origins / subpaths.
    base: local ? "./" : "/",
    plugins: [react(), tailwindcss(), copyWordData(local)],
    resolve: {
      alias: { "@": path.resolve(import.meta.dirname, "src") },
    },
    server: {
      port: 5173,
      proxy: {
        "/api": { target: API, changeOrigin: true },
        "/media": { target: API, changeOrigin: true },
      },
    },
    build: {
      outDir: "dist",
      sourcemap: false,
    },
  };
});

