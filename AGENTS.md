# Agent instructions

Project context, stack, design system and coding rules live in [CLAUDE.md](CLAUDE.md).
Architecture, schema and API contracts live in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

- **Package manager:** pnpm (`pnpm-lock.yaml`). `pnpm-workspace.yaml` blocks package versions
  published less than 24 hours ago; don't weaken that without asking the owner.
- **Generated files:** don't edit `src/routeTree.gen.ts` (TanStack Router) or
  `worker-configuration.d.ts` (`pnpm cf-typegen`).
- **Database:** schema changes go in a new numbered file in `migrations/`; never edit a
  migration that has been applied. `seeds/` is demo data: load it locally or into the separate
  demo database (`pnpm db:seed:demo`), never into production (`uoem-cribs-db --remote`).
- **Secrets:** `.dev.vars` locally and `wrangler secret put` in production. Never put them in
  `wrangler.jsonc` `vars`, source code or commits.
- **SQL:** parameterized D1 queries only (`prepare(...).bind(...)`), through `src/server/db/*`.
