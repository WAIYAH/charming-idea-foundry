# Architecture

CribLink Embu is one Cloudflare Worker that serves both the server-rendered React site and a JSON API,
backed by D1 (SQLite) and R2, with M-Pesa for viewing-fee escrow.

## Request flow

```
Browser ──► Worker: src/server.ts
             ├─ /api/* /media/* /sitemap.xml /robots.txt ──► Hono (src/server/api) ──┐
             └─ every other path ──► TanStack Start SSR                              │
                                     └─ loaders ─► createServerFn (src/server/fns) ──┤
                                                                                     ▼
                                     repositories (src/server/db, parameterized SQL) ──► D1 "DB"
                                     services (src/server/services)                  ├─► R2 "MEDIA_BUCKET"
                                                                                     └─► Daraja (OAuth, STK Push)
Safaricom ──► POST /api/mpesa/callback?token=… ──► escrow ledger
Cron "0 * * * *" ──► scheduled() ──► release fees held 48 h after a completed, undisputed tour
JS/CSS/favicon ──► Workers Assets (served before the Worker runs)
```

- **Two entry points, one data layer.** Public SEO pages load D1 data during SSR through server
  functions; dashboards, uploads and the M-Pesa callback use the REST API. Both call the same
  repositories, so there is no duplicated SQL and no Worker-to-itself HTTP hop.
- **Security headers** are added to every response in `src/server.ts`; Hono adds `secureHeaders` and a
  CSRF origin check on `/api/*`.
- **Local development** runs the Worker inside workerd through `@cloudflare/vite-plugin`, so `pnpm dev`
  has real D1/R2 bindings.

## Data model (`migrations/0001_init.sql`)

```
users ─┬─< properties (landlord_id) ──< property_media (deleted with the property)
       │     │  └─ caretaker_id ──► users (role = caretaker; cleared if that user is deleted)
       │     ├──< crib_tours ──1:1── escrow_transactions ──< escrow_events (append-only ledger)
       │     ├──< inquiries · listing_reports
       │     └──< saved_properties >── users (tenant)
       ├─< housing_requests (tenant) ──< request_responses (landlord, optional property)
       └─< users (caretaker.landlord_id → their landlord)
move_in_services · search_events  (standalone)
```

Conventions: TEXT ids, money as whole KES integers, UTC ISO-8601 timestamps (shown in Africa/Nairobi),
booleans as 0/1 with CHECKs. Neighbourhood slugs are validated in code (`src/lib/domain.ts`) so adding
an area doesn't need a table rebuild.

Key rules:

| Rule | Where |
|---|---|
| A caretaker belongs to exactly one landlord (`CHECK ((role = 'caretaker') = (landlord_id IS NOT NULL))`) and can only be assigned to that landlord's homes | schema + `routes/properties.ts`, `routes/dashboards.ts` |
| Caretaker permissions (`can_update_vacancy`, `can_host_tours`) gate vacancy toggles and tour hosting; deactivation applies on the next request | `routes/properties.ts`, `services/tours.ts`, `auth/session.ts` |
| Unverified landlords' new listings start `pending`; their edits to approved listings go back to `pending` | `db/properties.ts` |
| Marking a home Taken cancels its upcoming tours and refunds held fees | `services/tours.ts` |
| One cover photo per property (partial unique index) | schema |

## Viewing-fee escrow

```
pending ──(callback paid, amount matches)──► held ──(tenant confirms | cron 48 h | admin)──► released
   │                                          ├──(tenant dispute)──► disputed ──(admin)──► released | refunded
   └──(cancelled / timed out / not sent)──► failed   └──(tour cancelled)──► refunded
```

- Allowed transitions live in `src/server/escrow/state-machine.ts` (unit-tested).
- Every change runs `UPDATE … WHERE status = <the status just read>` plus an `escrow_events` insert in one
  D1 batch (`db/escrow.ts`), so duplicate callbacks and double clicks can't apply twice.
- Platform fee: `PLATFORM_FEE_PERCENT` (default 10), rounded to whole shillings.
- Payouts and refunds are ledger states only; money movement (M-Pesa B2C or reversal) is manual for now.

## API

JSON throughout. Errors: `{ "error": { "code", "message", "fields"? } }`.

| Area | Endpoints |
|---|---|
| Public | `GET /api/properties` (filters: `neighborhood, house_type, max_rent, max_walk, gate, water, wifi, token_meter, status, q, sort, page, page_size`) · `GET /api/properties/:slug` (+JSON-LD, counts a view) · `POST /api/properties/:id/inquiries` (returns a WhatsApp link) · `POST /api/properties/:id/reports` · `GET /api/requests` · `GET /api/services` · `GET /api/health` |
| Auth | `POST /api/auth/register` (tenant or landlord) · `POST /api/auth/login` (phone or email) · `POST /api/auth/logout` · `GET /api/auth/me` |
| Tenant | `POST /api/requests` · `PATCH /api/requests/:id` · `GET /api/saved` · `PUT/DELETE /api/saved/:propertyId` · `POST /api/tours` · `GET /api/tours/:id` · `POST /api/tours/:id/release` · `POST /api/tours/:id/dispute` · `POST /api/tours/:id/simulate-payment` (mock M-Pesa only; 404 otherwise) · `GET /api/tenant/overview` |
| Landlord & caretaker | `GET /api/landlord/overview` · `POST /api/properties` · `PATCH /api/properties/:id` · `PATCH /api/properties/:id/status` · `POST /api/media/upload?propertyId&kind&width&height&alt` (raw body → R2) · `PATCH/DELETE /api/media/:id` · `GET/POST /api/caretakers` · `PATCH /api/caretakers/:id` · `GET /api/tours` · `PATCH /api/tours/:id` · `POST /api/requests/:id/responses` · `GET /api/finance/summary` |
| Admin | `GET /api/admin/reports` · `GET /api/admin/moderation` · `PATCH /api/admin/verify/:userId` · `PATCH /api/admin/properties/:id/moderation` · `PATCH /api/admin/escrow/:txId` |
| System | `POST /api/mpesa/callback?token=…` · `GET /media/*` (Range support) · `GET /sitemap.xml` · `GET /robots.txt` |

`scripts/smoke-api.mjs` exercises all of these, including permissions and the full escrow lifecycle.

## SEO

- Public routes (`src/routes/_public.*`) are server-rendered; dashboards are `noindex` and disallowed
  in `robots.txt`.
- URLs: `/rentals/embu/<neighborhood>/<slug>` (slug fixed at creation) and `/rentals/embu/<neighborhood>`.
- `pageHead()` (`src/lib/head.ts`) sets title, description, canonical (from `PUBLIC_BASE_URL`),
  OpenGraph/Twitter, and JSON-LD in `<head>`:
  - listing: `RealEstateListing` + `FAQPage` + `BreadcrumbList`
  - neighbourhood: `ItemList` of `RealEstateListing` + `FAQPage` + `BreadcrumbList`
- FAQ answers are visible on the page and partly computed from live data (average rent, walking range,
  vacancies). Taken listings stay indexable with a Taken badge; suspended listings return 404.
- JSON-LD is escaped by `toJsonLdScript()` so landlord text can't close the `<script>` element.
- Media boxes reserve their aspect ratio from stored width/height (no layout shift); photos are shown
  uncropped (`object-contain`); offscreen images lazy-load; video uses `preload="none"` and a poster.

## Security

- Passwords: PBKDF2-SHA256 at 100,000 iterations (the Workers maximum), per-user salt, iteration count
  stored in the hash. Unknown accounts take the same time to reject as wrong passwords.
- Sessions: HS256 JWT (`JWT_SECRET`, algorithm pinned) in an HttpOnly, SameSite=Lax cookie (Secure on
  HTTPS), 7 days; the user is re-loaded (and must be active) on every request.
- Authorization in every handler (ownership, caretaker assignment and permissions); admins can't sign up.
- CSRF: SameSite=Lax plus Hono's origin check; TanStack's CSRF middleware on server functions.
- Credential forms post with `method="post"` and stay disabled until hydrated, so an early tap can't
  submit the password as a URL query string.
- SQL: only `prepare(...).bind(...)`; filter builders add placeholders, never values; LIKE input escaped.
- Uploads: content-type allow-list, size caps (10 MB photos, 95 MB video), served with `nosniff` and
  `Content-Security-Policy: default-src 'none'; sandbox`.
- Phone numbers never appear in public HTML; the inquiry endpoint returns the WhatsApp link.
- Secrets: `.dev.vars` locally, `wrangler secret put` in production; `wrangler.jsonc` only names them.

## Decisions

| Decision | Why |
|---|---|
| `@cloudflare/vite-plugin` with SSR instead of Lovable's Nitro wrapper or SPA mode | TanStack's official Workers path; real bindings in dev; SPA mode would lose server rendering |
| Hono 4.13 and vite-plugin 1.72 instead of Hono 5 / plugin 2 | Both majors were three days old at the time; the 24 h `minimumReleaseAge` guard also applies |
| `wrangler types` instead of `@cloudflare/workers-types` | Cloudflare's current recommendation |
| Raw parameterized SQL instead of Drizzle | Report queries are clearer in SQL; hand-reviewed migrations; one dependency fewer |
| Seed in `seeds/`, not `migrations/` | `migrations apply --remote` would otherwise ship fake listings and known demo passwords |
| Raw-body streaming uploads | No buffering of large videos in the Worker's 128 MB memory |
| Native `<select>` controls | Lighter and more usable on low-end phones than custom dropdowns |

## Not built yet

- Automated payouts/refunds (M-Pesa B2C / reversal) — needs extra Safaricom credentials and approval.
- Password reset (needs SMS or email codes); real-time chat (inquiries + WhatsApp hand-off today).
- Image resizing / video transcoding; uploads over ~95 MB (needs R2 multipart uploads).
- Rate limiting in code (use a Cloudflare WAF rule meanwhile).
