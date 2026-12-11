# CribLink Embu

House hunting and property listings for students, staff and residents around the **University of
Embu** — Kangaru, Bagik, Njukiri, Kamiu, Blue Valley and Embu Town.

- **Public site (no login, server-rendered for SEO):** search with filters, video-first listings with
  uncropped photos, neighbourhood guides, a house-hunter requests board and a move-in services
  directory.
- **Crib Tours:** physical or live-video viewings. Viewing fees are paid with M-Pesa (STK Push) and held
  in escrow until after the tour.
- **Dashboards:** tenant (`/dashboard/tenant`), landlord & caretaker (`/dashboard/landlord`), and admin,
  finance & reports (`/dashboard/admin`). Each has a collapsible sidebar with live counts and an
  overview; every section has its own URL (`?tab=tours`, `?tab=disputes`…) so it can be bookmarked.

Architecture, schema, API contracts and design decisions: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Stack

TanStack Start (React 19, SSR) · Vite 8 · Tailwind CSS v4 · shadcn/ui · Hono API · Cloudflare Workers ·
D1 (SQLite) · R2 · Safaricom Daraja (M-Pesa) · pnpm · Vitest.

## Run it locally (works offline)

Needs Node 24 and pnpm 10.

```powershell
pnpm install
Copy-Item .dev.vars.example .dev.vars   # then set JWT_SECRET and MPESA_CALLBACK_SECRET (see below)
pnpm db:migrate:local                    # create the local D1 schema
pnpm db:seed:local                       # load demo data (resets local data every time)
pnpm dev                                 # http://localhost:5173
```

Generate each secret with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

`pnpm dev` runs the app inside the real Workers runtime (workerd), with local D1 and R2 stored in
`.wrangler/state`. With `MPESA_ENV=mock` (the default in `.dev.vars.example`) nothing is sent to
Safaricom.

### Demo accounts (local seed only)

All use the password `CribDemo#2026`.

| Role                  | Log in with           | Notes                                     |
| --------------------- | --------------------- | ----------------------------------------- |
| Admin                 | `admin@criblink.test` | Reports, moderation, disputes             |
| Landlord (verified)   | `0700000101`          | Mercy — 4 listings, caretaker Kevin       |
| Landlord (unverified) | `0700000104`          | James — listings awaiting review          |
| Caretaker             | `0700000201`          | Kevin — can toggle vacancy and host tours |
| Tenant                | `0700000301`          | Joyline — saved cribs, tours, requests    |

### Paying for a tour locally (mock M-Pesa)

1. Log in as a tenant and book a tour on a listing with a viewing fee. The dialog waits for payment.
2. Click **Simulate payment** (or **Simulate cancel**) in the dialog, or on the unpaid tour in the
   tenant dashboard. It plays the callback Safaricom would send through the normal handler. These
   buttons exist only with `MPESA_ENV=mock`; the endpoint returns 404 otherwise. To play the raw
   callback by hand instead (as `pnpm smoke:api` does):

   ```powershell
   pnpm wrangler d1 execute uoem-cribs-db --local --command "SELECT checkout_request_id, amount_kes FROM escrow_transactions WHERE status = 'pending'"
   node scripts/simulate-mpesa-callback.mjs <CheckoutRequestID> <amount>            # paid
   node scripts/simulate-mpesa-callback.mjs <CheckoutRequestID> <amount> cancelled  # failed
   ```

3. The dialog switches to "held in escrow". The host confirms and completes the tour, then the tenant
   releases the fee — or it's released automatically 48 hours after completion. To run that hourly job
   now, open `http://localhost:5173/cdn-cgi/handler/scheduled`.

## Scripts

| Command                                       | What it does                                                                             |
| --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `pnpm dev`                                    | Dev server with SSR in workerd, local D1/R2                                              |
| `pnpm build`                                  | Production build (`dist/client` assets + `dist/server` Worker)                           |
| `pnpm preview`                                | Serve the production build locally                                                       |
| `pnpm run deploy`                             | Build and deploy to Cloudflare (**not** `pnpm deploy`, which is a pnpm built-in)         |
| `pnpm typecheck` · `pnpm lint` · `pnpm test`  | TypeScript, ESLint, Vitest (unit + routing tests)                                        |
| `pnpm smoke:api [baseUrl]`                    | 70 end-to-end API checks against a running local server (run `pnpm db:seed:local` first) |
| `pnpm cf-typegen`                             | Regenerate `worker-configuration.d.ts` after changing `wrangler.jsonc`                   |
| `pnpm db:migrate:local` / `db:migrate:remote` | Apply `migrations/` to local / production D1                                             |
| `pnpm db:seed:local`                          | Reset local data to the demo seed (never run against production)                         |
| `pnpm run deploy:demo`                        | Build and deploy the client demo (see below)                                             |
| `pnpm db:migrate:demo` / `db:seed:demo`       | Apply migrations to / reset the data of the client demo's own D1                         |

## Client demo

A demo with the seed data runs at **https://embuhousehunting.nakolaexpertsystems.com**. It is a
separate Worker (`criblink-embu-demo`, the `demo` environment in `wrangler.jsonc`) with its own D1
database and R2 bucket, so it never touches production. M-Pesa runs in mock mode, so tenants pay
viewing fees with the **Simulate payment** button, and every response carries
`X-Robots-Tag: noindex` so the made-up listings stay out of search results. The demo logins are the
ones in the table above.

```powershell
pnpm run deploy:demo   # deploy the current code to the demo
pnpm db:seed:demo      # reset the demo data (also moves "upcoming" tours back into the future)
pnpm db:migrate:demo   # after adding a migration
```

The demo's secrets live in `.dev.vars.demo` (gitignored). Cloudflare keeps them between deploys; upload
them again only if you change them: `pnpm run deploy:demo --secrets-file .dev.vars.demo`.

## Deploy to Cloudflare

Nothing in this repo creates paid resources by itself. Before you start:

- **R2:** Cloudflare asks for a payment method before enabling R2, even within the free 10 GB tier.
- **CPU:** the Workers Free plan allows 10 ms of CPU per request. Password hashing alone measured ~19 ms
  locally, and page rendering adds more, so use **Workers Paid ($5/month)** for production.
- **M-Pesa:** production needs a Paybill or Till number and Safaricom's Go-Live approval.

Steps (PowerShell, from the project folder):

```powershell
pnpm wrangler login

# 1. Database: copy the printed database_id into wrangler.jsonc (d1_databases[0].database_id)
pnpm wrangler d1 create uoem-cribs-db
pnpm db:migrate:remote

# 2. Media bucket
pnpm wrangler r2 bucket create uoem-cribs-media

# 3. Secrets — each command prompts for the value, so it never lands in a file or your shell history.
#    If Wrangler offers to create the Worker first, answer yes.
pnpm wrangler secret put JWT_SECRET
pnpm wrangler secret put MPESA_CONSUMER_KEY
pnpm wrangler secret put MPESA_CONSUMER_SECRET
pnpm wrangler secret put MPESA_PASSKEY
pnpm wrangler secret put MPESA_CALLBACK_SECRET

# 4. In wrangler.jsonc "vars": set PUBLIC_BASE_URL to your https origin and MPESA_ENV
#    (sandbox while testing, production after Go-Live). Then build and deploy:
pnpm run deploy
```

**First admin:** register at `/register`, then promote that account:

```powershell
pnpm wrangler d1 execute uoem-cribs-db --remote --command "UPDATE users SET role = 'admin', is_verified = 1 WHERE phone = '2547XXXXXXXX'"
```

**Recommended dashboard settings:** a WAF rate-limiting rule on `/api/auth/*` and the public `POST`
endpoints, and a custom domain so `PUBLIC_BASE_URL` and canonical URLs are stable.

## M-Pesa

- `MPESA_ENV=sandbox` uses Safaricom's sandbox (`174379` is their public test Paybill). Callbacks must
  reach a public HTTPS URL, so test the sandbox on a deployed preview rather than `localhost`.
- The callback URL is `${PUBLIC_BASE_URL}/api/mpesa/callback?token=${MPESA_CALLBACK_SECRET}`. A callback
  is accepted only with the right token, a matching pending `CheckoutRequestID` and the exact amount.
  Repeated callbacks are ignored.
- **Payouts and refunds are not automated yet.** "Released" and "refunded" are ledger states; send the
  money with M-Pesa B2C or a reversal until the B2C API is integrated.

## Project layout

```
migrations/          D1 schema (apply with wrangler)          seeds/     local demo data
scripts/             hash-password, smoke-api, simulate-mpesa-callback
src/server.ts        Worker entry: /api, /media, sitemap, robots → Hono; everything else → SSR; cron
src/server/          api/ (Hono routes), db/ (parameterized SQL), services/, auth/, mpesa/, fns/ (SSR server functions)
src/lib/             shared types, validation (zod), formatting, SEO/JSON-LD, API client
src/components/      site, listings, dialogs, dashboard, landlord, admin
src/routes/          _public.* (indexable pages), dashboard.* (private, noindex)
```

## Credits

Website and system developed by [Nakola Expert Systems](https://nakolaexpertsystems.com/).
