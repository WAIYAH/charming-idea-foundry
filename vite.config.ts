import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import tsConfigPaths from "vite-tsconfig-paths";

// Plugin order follows the official TanStack Start + Cloudflare Workers setup:
// the Cloudflare plugin runs the SSR environment inside workerd, so `pnpm dev`
// has real D1/R2 bindings (persisted under .wrangler/state).
// Never set ssr.external / resolve.external: a Worker cannot resolve modules at runtime.
export default defineConfig({
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ],
});
