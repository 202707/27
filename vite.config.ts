/**
 * vite.config.ts — BusinessKit Tauri App
 *
 * Uses Qwik City static adapter (pre-renders HTML → Tauri webview loads it).
 * Tailwind v4 via @tailwindcss/vite — no postcss config needed.
 * Tauri dev server runs at http://localhost:5173
 */
import { defineConfig } from "vite";
import { qwikVite } from "@builder.io/qwik/optimizer";
import { qwikCity } from "@builder.io/qwik-city/vite";
import tailwindcss from "@tailwindcss/vite";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig(() => {
  return {
    plugins: [
      tailwindcss(),          // Tailwind v4 — must come before qwikCity
      qwikCity(),
      qwikVite(),
      tsconfigPaths({ root: "." }),
    ],
    server: {
      headers: {
        "Cache-Control": "public, max-age=0",
      },
      watch: {
        ignored: ["**/src-tauri/**"],
      },
    },
    preview: {
      headers: {
        "Cache-Control": "public, max-age=600",
      },
    },
  };
});
