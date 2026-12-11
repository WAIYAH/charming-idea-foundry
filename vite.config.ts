import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Pre-bundle dependencies that are only reached from some routes (dashboards, dialogs).
// Otherwise Vite discovers them mid-session, re-optimizes and reloads, and pages loaded
// before the reload mix two React builds ("Invalid hook call"). Dev-only; builds are unaffected.
const LAZY_DEPS = [
  "@radix-ui/react-avatar",
  "@radix-ui/react-dialog",
  "@radix-ui/react-dropdown-menu",
  "@radix-ui/react-progress",
  "@radix-ui/react-separator",
  "@radix-ui/react-slot",
  "@radix-ui/react-switch",
  "@radix-ui/react-tabs",
  "@radix-ui/react-tooltip",
  "@tanstack/react-query",
  "class-variance-authority",
  "clsx",
  "lucide-react",
  "recharts",
  "sonner",
  "tailwind-merge",
  "zod",
];

// Plugin order follows the official TanStack Start + Cloudflare Workers setup:
// the Cloudflare plugin runs the SSR environment inside workerd, so `pnpm dev`
// has real D1/R2 bindings (persisted under .wrangler/state).
// Never set ssr.external / resolve.external: a Worker cannot resolve modules at runtime.
export default defineConfig({
  resolve: { tsconfigPaths: true, dedupe: ["react", "react-dom"] },
  optimizeDeps: { include: LAZY_DEPS },
  environments: { ssr: { optimizeDeps: { include: LAZY_DEPS } } },
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ],
});
