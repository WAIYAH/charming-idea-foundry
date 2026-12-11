#!/usr/bin/env node
// Builds the "demo" environment from wrangler.jsonc and deploys it to
// https://embuhousehunting.nakolaexpertsystems.com. It exists because the usual
// `CLOUDFLARE_ENV=demo vite build` doesn't work in Windows shells.
//
//   pnpm run deploy:demo                                   # later deploys
//   pnpm run deploy:demo --secrets-file .dev.vars.demo     # first deploy (uploads the secrets)
import { execFileSync } from "node:child_process";

// Set by `pnpm run`; calling pnpm's own script through node avoids spawning pnpm.cmd in a shell.
const pnpm = process.env.npm_execpath;
if (!pnpm) {
  console.error("Run this with `pnpm run deploy:demo`, not with node directly.");
  process.exit(1);
}

function run(args, env = process.env) {
  execFileSync(process.execPath, [pnpm, ...args], { stdio: "inherit", env });
}

// The Cloudflare Vite plugin bakes the selected environment into dist/server/wrangler.json,
// which `wrangler deploy` then uses, so the deploy step itself takes no --env.
run(["build"], { ...process.env, CLOUDFLARE_ENV: "demo" });
run(["wrangler", "deploy", ...process.argv.slice(2)]);
