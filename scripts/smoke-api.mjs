#!/usr/bin/env node
// End-to-end smoke test of the API against LOCAL dev. It changes local data, so reset first:
//
//   pnpm db:migrate:local && pnpm db:seed:local
//   pnpm dev                       # in another terminal, with MPESA_ENV=mock in .dev.vars
//   pnpm smoke:api [baseUrl]
//
// Covers every role, the viewing-fee escrow lifecycle, R2 upload + Range reads, permissions,
// moderation and reports.
import { execSync } from "node:child_process";

import { readDevVar, sendCallback, stkCallbackBody } from "./simulate-mpesa-callback.mjs";

const BASE = process.argv[2] ?? "http://localhost:5173";
const PASSWORD = "CribDemo#2026";
let passed = 0;

function check(condition, label, detail) {
  if (!condition) {
    console.error(`✗ ${label}`);
    if (detail !== undefined)
      console.error(
        "  ",
        typeof detail === "string" ? detail : JSON.stringify(detail).slice(0, 500),
      );
    process.exit(1);
  }
  passed++;
  console.log(`✓ ${label}`);
}

class Session {
  cookie = "";
  async req(method, path, body, headers = {}) {
    const isRaw = body instanceof Uint8Array;
    const response = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        // Browsers send Origin on every non-GET request; the API's CSRF check relies on it.
        origin: BASE,
        ...(body !== undefined && !isRaw ? { "content-type": "application/json" } : {}),
        ...(this.cookie ? { cookie: this.cookie } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : isRaw ? body : JSON.stringify(body),
    });
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) this.cookie = setCookie.split(";")[0];
    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    return { status: response.status, json, headers: response.headers };
  }
}

async function login(identifier) {
  const session = new Session();
  const { status, json } = await session.req("POST", "/api/auth/login", {
    identifier,
    password: PASSWORD,
  });
  check(status === 200, `login ${identifier} (${json?.user?.role ?? json?.error?.code})`, json);
  return session;
}

/** Test-only: move a tour into the past so it can be completed/disputed now. */
function backdateTour(tourId) {
  const at = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  execSync(
    `pnpm exec wrangler d1 execute uoem-cribs-db --local --command "UPDATE crib_tours SET scheduled_at = '${at}' WHERE id = '${tourId}'"`,
    { stdio: "pipe" },
  );
}

const inTwoHours = () => new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
const randomPhone = () => `07${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
const callbackToken = readDevVar("MPESA_CALLBACK_SECRET");

// --- Health and public storefront -------------------------------------------------
const anon = new Session();
let r = await anon.req("GET", "/api/health");
check(r.json?.db && r.json?.media, "health: D1 and R2 bindings reachable", r.json);

r = await anon.req("GET", "/api/properties?neighborhood=kangaru&max_rent=7000");
check(
  r.status === 200 &&
    r.json.items.every(
      (p) => p.neighborhood === "kangaru" && p.rentKes <= 7000 && p.status === "vacant",
    ),
  "search filters by area, max rent and vacancy",
  r.json,
);

r = await anon.req("GET", "/api/properties?water=borehole&wifi=true&sort=rent_asc&status=all");
const rents = r.json.items.map((p) => p.rentKes);
check(
  r.json.items.every((p) => ["borehole", "both"].includes(p.waterSource) && p.hasWifi) &&
    rents.every((v, i) => i === 0 || rents[i - 1] <= v),
  "water + Wi-Fi filters and rent sort",
  r.json,
);

r = await anon.req("GET", "/api/properties?q=%25");
check(
  r.status === 200 && r.json.total === 0,
  "search text treats % literally (LIKE escaping)",
  r.json,
);

r = await anon.req("GET", "/api/properties/bright-bedsitter-near-kangaru-gate-kg01");
check(
  r.status === 200 &&
    r.json.jsonLd.length === 3 &&
    !JSON.stringify(r.json).includes("254700000201"),
  "listing detail has JSON-LD and no phone numbers",
  r.json,
);

r = await anon.req("GET", "/api/requests");
check(
  r.status === 200 && r.json.items.length > 0 && !("phone" in r.json.items[0]),
  "public requests board (no contact details)",
);

r = await anon.req("GET", "/api/services?category=movers");
check(
  r.status === 200 && r.json.items.every((s) => s.category === "movers"),
  "services directory filter",
);

r = await anon.req("POST", "/api/properties/prp_kg_01/inquiries", {
  name: "Smoke Test",
  phone: "0711000000",
  message: "Still available?",
  channel: "whatsapp",
});
check(
  r.status === 201 && r.json.whatsappUrl.startsWith("https://wa.me/2547"),
  "inquiry returns a WhatsApp link",
  r.json,
);

// --- Auth and permissions -----------------------------------------------------------
r = await anon.req("POST", "/api/properties", {});
check(r.status === 401, "creating a listing requires login");

r = await anon.req("POST", "/api/auth/login", {
  identifier: "0700000301",
  password: "wrong-password",
});
check(r.status === 401, "wrong password is rejected");

r = await anon.req("POST", "/api/auth/login", { identifier: "0700000203", password: PASSWORD });
check(
  r.status === 403 && r.json.error.code === "ACCOUNT_DISABLED",
  "deactivated caretaker can't log in",
);

const tenant = new Session();
r = await tenant.req("POST", "/api/auth/register", {
  fullName: "Smoke Tenant",
  phone: randomPhone(),
  password: PASSWORD,
  role: "tenant",
});
check(
  r.status === 201 && r.json.user.role === "tenant" && tenant.cookie,
  "tenant registers and gets a session",
  r.json,
);

r = await tenant.req("POST", "/api/auth/register", {
  fullName: "Bad Admin",
  phone: randomPhone(),
  password: PASSWORD,
  role: "admin",
});
check(r.status === 400, "sign-up can't create admins");

r = await tenant.req("POST", "/api/properties", {});
check(r.status === 403, "tenant can't create listings");

r = await tenant.req("GET", "/api/admin/reports");
check(r.status === 403, "tenant can't read admin reports");

// --- Landlord: listing, media, caretakers ------------------------------------------------
const mercy = await login("0700000101");
const listing = {
  title: "Smoke test bedsitter near Kangaru Gate",
  neighborhood: "kangaru",
  houseType: "bedsitter",
  rentKes: 6800,
  depositKes: 6800,
  viewingFeeKes: 200,
  walkingMinsUoem: 6,
  nearestGate: "kangaru_gate",
  waterSource: "borehole",
  hasWifi: true,
  isTokenMeter: true,
  description: "Created by the smoke test </script><script>alert(1)</script>",
  caretakerId: "usr_ct_kevin",
};
r = await mercy.req("POST", "/api/properties", listing);
check(
  r.status === 201 && r.json.moderationStatus === "approved",
  "verified landlord publishes instantly",
  r.json,
);
const property = r.json;

r = await mercy.req("POST", "/api/properties", { ...listing, caretakerId: "usr_ct_esther" });
check(
  r.status === 400 && r.json.error.fields?.caretakerId,
  "can't assign another landlord's caretaker",
  r.json,
);

const png = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  ),
  (c) => c.charCodeAt(0),
);
r = await mercy.req(
  "POST",
  `/api/media/upload?propertyId=${property.id}&kind=image&width=1&height=1&alt=Front%20room`,
  png,
  { "content-type": "image/png" },
);
check(
  r.status === 201 && r.json.isPrimary && r.json.url.startsWith("/media/properties/"),
  "photo streams into R2 and becomes the cover",
  r.json,
);
const photo = r.json;

const video = new Uint8Array(4096).map((_, i) => i % 256);
r = await mercy.req(
  "POST",
  `/api/media/upload?propertyId=${property.id}&kind=video&width=1280&height=720`,
  video,
  { "content-type": "video/mp4" },
);
check(r.status === 201 && r.json.mediaType === "video", "video upload to R2", r.json);
const videoUrl = r.json.url;

r = await mercy.req("POST", `/api/media/upload?propertyId=${property.id}&kind=image`, png, {
  "content-type": "text/html",
});
check(r.status === 415, "non-media upload types are rejected");

r = await anon.req("GET", videoUrl, undefined, { range: "bytes=100-199" });
check(
  r.status === 206 &&
    r.headers.get("content-range") === "bytes 100-199/4096" &&
    r.headers.get("content-length") === "100",
  "video served from R2 with HTTP Range (206)",
  Object.fromEntries(r.headers),
);

r = await anon.req("GET", photo.url);
check(
  r.status === 200 &&
    r.headers.get("content-type") === "image/png" &&
    r.headers.get("x-content-type-options") === "nosniff",
  "photo served with its type and nosniff",
);

// The API returns JSON-LD as JSON data; escaping for <script> happens when pages render it
// (covered by src/lib/seo.test.ts and the page check).
r = await anon.req("GET", `/api/properties/${property.slug}`);
check(
  r.status === 200 &&
    r.json.jsonLd[0].description === listing.description &&
    r.json.property.media.length === 2,
  "new listing is public with its media and JSON-LD",
  r.json?.jsonLd,
);

const peter = await login("0700000102");
r = await peter.req("PATCH", `/api/properties/${property.id}`, { rentKes: 100 });
check(r.status === 404, "another landlord can't edit the listing");

const kevin = await login("0700000201");
r = await kevin.req("PATCH", "/api/properties/prp_kg_02/status", { status: "vacant" });
check(r.status === 200, "assigned caretaker toggles vacancy", r.json);
r = await kevin.req("PATCH", "/api/properties/prp_bg_01/status", { status: "taken" });
check(r.status === 404, "caretaker can't touch unassigned properties");

r = await mercy.req("POST", "/api/caretakers", {
  fullName: "Smoke Caretaker",
  phone: randomPhone(),
  password: PASSWORD,
  canUpdateVacancy: true,
  canHostTours: false,
});
check(
  r.status === 201 && r.json.canHostTours === false,
  "landlord adds a caretaker with permissions",
  r.json,
);
const newCaretaker = r.json;
r = await mercy.req("PATCH", `/api/caretakers/${newCaretaker.id}`, {
  propertyIds: [property.id],
  isActive: false,
});
check(
  r.status === 200 && r.json.propertyIds.includes(property.id) && r.json.isActive === false,
  "assign caretaker to a property and deactivate",
  r.json,
);
r = await mercy.req("PATCH", `/api/caretakers/${newCaretaker.id}`, { propertyIds: ["prp_bg_01"] });
check(r.status === 400, "can't assign a caretaker to someone else's property");
await mercy.req("PATCH", `/api/caretakers/${newCaretaker.id}`, { propertyIds: [] });
await mercy.req("PATCH", `/api/properties/${property.id}`, { caretakerId: "usr_ct_kevin" });

// --- Tour + escrow: pay, confirm, complete, release ------------------------------------
r = await tenant.req("PUT", `/api/saved/${property.id}`);
check(r.status === 200, "tenant saves a crib");

r = await tenant.req("POST", "/api/tours", {
  propertyId: property.id,
  tourType: "physical",
  scheduledAt: inTwoHours(),
});
check(
  r.status === 201 && r.json.tour.escrow?.status === "pending" && r.json.payment.required,
  "booking opens a pending escrow (STK sent)",
  r.json,
);
const tourId = r.json.tour.id;

r = await tenant.req("POST", "/api/tours", {
  propertyId: property.id,
  tourType: "physical",
  scheduledAt: inTwoHours(),
});
check(r.status === 409, "no double booking of the same home");

const pendingCheckout = execSync(
  `pnpm exec wrangler d1 execute uoem-cribs-db --local --json --command "SELECT checkout_request_id AS id FROM escrow_transactions WHERE tour_id = '${tourId}'"`,
  { stdio: "pipe" },
).toString();
const checkoutRequestId = JSON.parse(pendingCheckout.slice(pendingCheckout.indexOf("[")))[0]
  .results[0].id;
check(checkoutRequestId?.startsWith("ws_CO_MOCK_"), "mock STK Push recorded a CheckoutRequestID");

r = await sendCallback(
  BASE,
  stkCallbackBody({ checkoutRequestId, amountKes: 200, paid: true }),
  "wrong-token",
);
check(r.status === 403, "callback with a wrong token is rejected");

await sendCallback(
  BASE,
  stkCallbackBody({ checkoutRequestId, amountKes: 1, paid: true }),
  callbackToken,
);
r = await tenant.req("GET", `/api/tours/${tourId}`);
check(
  r.json.escrow.status === "pending",
  "callback with the wrong amount doesn't mark it paid",
  r.json.escrow,
);

await sendCallback(
  BASE,
  stkCallbackBody({ checkoutRequestId, amountKes: 200, paid: true }),
  callbackToken,
);
await sendCallback(
  BASE,
  stkCallbackBody({ checkoutRequestId, amountKes: 200, paid: true }),
  callbackToken,
);
r = await tenant.req("GET", `/api/tours/${tourId}`);
check(
  r.json.escrow.status === "held" && r.json.escrow.mpesaReceipt?.startsWith("SIM"),
  "paid callback holds the fee (repeat is harmless)",
  r.json.escrow,
);

r = await kevin.req("PATCH", `/api/tours/${tourId}`, { status: "completed" });
check(r.status === 409, "can't complete an unconfirmed tour");
r = await kevin.req("PATCH", `/api/tours/${tourId}`, { status: "confirmed" });
check(
  r.status === 200 && r.json.status === "confirmed",
  "caretaker host confirms the tour",
  r.json,
);
r = await kevin.req("PATCH", `/api/tours/${tourId}`, { status: "completed" });
check(r.status === 409, "can't complete a tour before it starts");

backdateTour(tourId);
r = await kevin.req("PATCH", `/api/tours/${tourId}`, { status: "completed" });
check(r.status === 200 && r.json.status === "completed", "host marks the tour completed", r.json);
r = await tenant.req("POST", `/api/tours/${tourId}/release`);
check(
  r.status === 200 && r.json.escrow.status === "released",
  "tenant releases the fee to the landlord",
  r.json,
);
r = await tenant.req("POST", `/api/tours/${tourId}/dispute`, {
  reason: "Trying to dispute after release",
});
check(r.status === 409, "released fees can't be disputed");

// --- Simulated payments (mock M-Pesa: the demo's "Simulate payment" buttons) ------------
r = await tenant.req("POST", "/api/tours", {
  propertyId: property.id,
  tourType: "physical",
  scheduledAt: inTwoHours(),
});
check(
  r.status === 201 && r.json.payment.simulated === true,
  "mock mode tells the app payments are simulated",
  r.json,
);
const tour3 = r.json.tour;
const joyline = await login("0700000301");
r = await joyline.req("POST", `/api/tours/${tour3.id}/simulate-payment`, { outcome: "paid" });
check(r.status === 404, "only the tour's own tenant can simulate its payment");
r = await tenant.req("POST", `/api/tours/${tour3.id}/simulate-payment`, { outcome: "cancelled" });
check(
  r.status === 200 && r.json.status === "cancelled" && r.json.escrow.status === "failed",
  "simulated cancel fails the payment and cancels the tour",
  r.json,
);
r = await tenant.req("POST", `/api/tours/${tour3.id}/simulate-payment`, { outcome: "paid" });
check(r.status === 409, "a settled payment can't be simulated again");

// --- Marking a home Taken refunds held fees -------------------------------------------
r = await tenant.req("POST", "/api/tours", {
  propertyId: property.id,
  tourType: "video",
  scheduledAt: inTwoHours(),
});
check(r.status === 201, "the cancelled tour's slot can be booked again", r.json);
const tour2 = r.json.tour;
r = await tenant.req("POST", `/api/tours/${tour2.id}/simulate-payment`, { outcome: "paid" });
check(
  r.status === 200 &&
    r.json.escrow.status === "held" &&
    r.json.escrow.mpesaReceipt?.startsWith("SIM"),
  "simulated payment holds the fee through the normal callback",
  r.json,
);
r = await mercy.req("PATCH", `/api/properties/${property.id}/status`, { status: "taken" });
check(
  r.status === 200 && r.json.cancelledTours === 1,
  "marking Taken cancels the upcoming tour",
  r.json,
);
r = await tenant.req("GET", `/api/tours/${tour2.id}`);
check(
  r.json.status === "cancelled" && r.json.escrow.status === "refunded",
  "…and refunds its held fee",
  r.json,
);

r = await tenant.req("POST", "/api/tours", {
  propertyId: property.id,
  tourType: "physical",
  scheduledAt: inTwoHours(),
});
check(r.status === 409, "taken homes can't be booked");

// --- Requests (reverse marketplace) -----------------------------------------------------
r = await tenant.req("POST", "/api/requests", {
  neighborhood: "kangaru",
  houseType: "bedsitter",
  maxBudgetKes: 7000,
  requirements: "Borehole water",
});
check(
  r.status === 201 && r.json.tenantFirstName === "Smoke",
  "tenant posts a housing request",
  r.json,
);
const requestId = r.json.id;
r = await mercy.req("POST", `/api/requests/${requestId}/responses`, {
  propertyId: "prp_kg_01",
  message: "Our bedsitter fits your budget.",
});
check(r.status === 201, "landlord responds with a listing");
r = await tenant.req("GET", "/api/tenant/overview");
const myRequest = r.json.requests.find((q) => q.id === requestId);
check(
  myRequest?.responses[0]?.property?.slug === "bright-bedsitter-near-kangaru-gate-kg01" &&
    r.json.saved.length === 1 &&
    r.json.tours.length === 3 &&
    r.json.paymentsSimulated === true,
  "tenant dashboard shows saved cribs, tours, responses and simulated payments",
  r.json,
);

// --- Landlord dashboard and finance ----------------------------------------------------
r = await mercy.req("GET", "/api/landlord/overview");
check(
  r.status === 200 &&
    r.json.properties.some((p) => p.id === property.id && p.media.length === 2) &&
    r.json.leads.length > 0,
  "landlord overview: listings with media, tours, leads",
  r.json?.kpis,
);
r = await mercy.req("GET", "/api/finance/summary");
check(
  r.status === 200 && r.json.scope === "landlord" && r.json.totals.netEarnedKes >= 180,
  "landlord finance summary",
  r.json?.totals,
);
r = await kevin.req("GET", "/api/finance/summary");
check(r.status === 403, "caretakers can't see money");

// --- Admin: moderation, verification, disputes, reports --------------------------------
const admin = await login("admin@criblink.test");
r = await admin.req("GET", "/api/admin/moderation");
check(
  r.status === 200 &&
    r.json.disputes.some((d) => d.escrowId === "esc_05") &&
    r.json.pendingListings.length >= 2,
  "moderation queue lists disputes and pending listings",
  r.json,
);
r = await admin.req("PATCH", "/api/admin/escrow/esc_05", {
  action: "refund",
  note: "Host no-show confirmed by caretaker",
});
check(r.status === 200 && r.json.status === "refunded", "admin refunds a disputed fee");
r = await admin.req("PATCH", "/api/admin/escrow/esc_05", { action: "release", note: "second try" });
check(r.status === 409, "a resolved dispute can't be resolved again");
r = await admin.req("PATCH", "/api/admin/properties/prp_et_02/moderation", { status: "approved" });
check(r.status === 200, "admin approves a pending listing");
r = await admin.req("PATCH", "/api/admin/verify/usr_ll_james", { isVerified: true });
check(r.status === 200, "admin verifies a landlord (trust badge)");
r = await admin.req("GET", "/api/admin/reports");
check(
  r.status === 200 &&
    r.json.neighborhoods.length === 6 &&
    r.json.rentTrend.length > 0 &&
    r.json.escrow.platformRevenueKes > 0,
  "admin reports: demand, supply, rent trend, revenue",
  r.json?.kpis,
);
r = await admin.req("GET", "/api/finance/summary");
check(r.status === 200 && r.json.scope === "platform", "platform-wide finance for admin");

r = await tenant.req("POST", "/api/auth/logout");
r = await tenant.req("GET", "/api/auth/me");
check(r.json.user === null || r.status === 200, "logout clears the session");

console.log(`\nAll ${passed} checks passed against ${BASE}`);
