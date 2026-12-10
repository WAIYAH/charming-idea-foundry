# Project Context: University of Embu House-Hunting & Listing Platform
A CribHunter-inspired, SEO-first rental marketplace and multi-role dashboard for students, staff, and residents around the University of Embu (Kangaru, Bagik, Njukiri, Kamiu, Blue Valley, and Embu Town) in Embu County, Kenya.

## Tech Stack & Infrastructure
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide Icons
- **Runtime & Hosting:** Cloudflare Workers / Pages (`@cloudflare/vite-plugin` or Hono API routes)
- **Database:** Cloudflare D1 (SQLite) using Drizzle ORM or raw parameterized SQL
- **Media Storage:** Cloudflare R2 (for uncropped property photos and video walkthroughs)
- **Payments:** Safaricom M-Pesa Daraja API (STK Push for viewing-fee escrow)
- **Package Manager:** `pnpm` (prefer `pnpm` commands; adapt if `package-lock.json` is present)

## Visual & Design System (Strict 60-30-10 Balance)
- **60% Canvas:** Warm Alabaster (`#F8FAFC`) background, Pure White (`#FFFFFF`) cards, subtle `#E2E8F0` borders.
- **30% Brand Structure:** Savannah Emerald (`#059669`) for primary headers, active navigation states, and verified trust badges.
- **10% Accents:** Sunburst Amber (`#F59E0B`) for primary CTAs ("Book Tour", "Post Request", "List Property"); Electric Coral (`#F43F5E`) strictly for "Hot Offer" or "Taken" status badges.
- **Typography:** `Plus Jakarta Sans` (headings) and `Inter` (body & `KES` pricing).

## Coding & Architecture Rules
1. **Zero Lovable/Supabase Lock-in:** Remove any unused `@supabase/*` dependencies or Lovable watermark/tagger plugins when migrating to Cloudflare.
2. **Database Security:** Always use parameterized queries (`db.prepare(...).bind(...)`) against Cloudflare D1. Never concatenate user input into SQL strings.
3. **Media Performance:** Store all property videos and photos in Cloudflare R2. Serve images/videos with explicit aspect ratios to prevent Cumulative Layout Shift (CLS) and lazy-load offscreen media.
4. **Programmatic Local SEO:** Maintain clean URLs (`/rentals/embu/<neighborhood>/<slug>`), dynamic `<title>` and meta tags, and valid `RealEstateListing` + `FAQPage` JSON-LD schema on every property and neighborhood route.
5. **Currency & Localization:** Format all currency as `KES` (e.g., `KES 6,500/mo`). Keep neighborhood distances anchored to University of Embu Main Gate and Kangaru Gate.

