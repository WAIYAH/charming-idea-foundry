import { Hono } from "hono";

import {
  disputeSchema,
  simulatePaymentSchema,
  tourBookingSchema,
  tourUpdateSchema,
} from "@/lib/validation";

import { getTourAccess, getTourView, listTours, type TourScope } from "../../db/tours";
import { forbidden, notFound, parseJson } from "../../http";
import {
  bookTour,
  disputeTourFee,
  handleStkCallback,
  releaseTourFee,
  simulateTourPayment,
  updateTour,
} from "../../services/tours";
import { safeEqual } from "../../util";
import { requireRole, requireUser } from "../middleware/auth";
import type { AppBindings } from "../types";

/** Crib Tours, mounted at /api/tours. */
export const tourRoutes = new Hono<AppBindings>()
  .post("/", async (c) => {
    const tenant = requireRole(c, "tenant");
    const input = await parseJson(c, tourBookingSchema);
    return c.json(await bookTour(c.env, c.req.url, tenant, input), 201);
  })

  .get("/", async (c) => {
    const user = requireUser(c);
    const scope: TourScope | null =
      user.role === "tenant"
        ? { column: "tenant_id", id: user.id }
        : user.role === "landlord"
          ? { column: "landlord_id", id: user.id }
          : user.role === "caretaker"
            ? { column: "caretaker_id", id: user.id }
            : null;
    if (!scope) throw forbidden();
    return c.json({ items: await listTours(c.env.DB, scope) });
  })

  .get("/:id", async (c) => {
    const user = requireUser(c);
    const access = await getTourAccess(c.env.DB, c.req.param("id"));
    const canView =
      access &&
      (user.role === "admin" ||
        user.id === access.tenantId ||
        user.id === access.landlordId ||
        user.id === access.caretakerId);
    if (!canView) throw notFound("Tour");
    return c.json(await getTourView(c.env.DB, access.id));
  })

  .patch("/:id", async (c) => {
    const user = requireRole(c, "tenant", "landlord", "caretaker");
    const input = await parseJson(c, tourUpdateSchema);
    return c.json(await updateTour(c.env.DB, user, c.req.param("id"), input));
  })

  .post("/:id/release", async (c) => {
    const tenant = requireRole(c, "tenant");
    return c.json(await releaseTourFee(c.env.DB, tenant, c.req.param("id")));
  })

  .post("/:id/dispute", async (c) => {
    const tenant = requireRole(c, "tenant");
    const { reason } = await parseJson(c, disputeSchema);
    return c.json(await disputeTourFee(c.env.DB, tenant, c.req.param("id"), reason));
  })

  // 404 unless MPESA_ENV is mock (local development and the client demo).
  .post("/:id/simulate-payment", async (c) => {
    const tenant = requireRole(c, "tenant");
    const { outcome } = await parseJson(c, simulatePaymentSchema);
    return c.json(await simulateTourPayment(c.env, tenant, c.req.param("id"), outcome === "paid"));
  });

/** Safaricom Daraja STK Push results, mounted at /api/mpesa. */
export const mpesaRoutes = new Hono<AppBindings>().post("/callback", async (c) => {
  // Daraja callbacks carry no signature, so the URL includes a secret token we generated.
  if (!safeEqual(c.req.query("token") ?? "", c.env.MPESA_CALLBACK_SECRET)) {
    console.warn("Rejected an M-Pesa callback with a missing or wrong token");
    return c.json({ ResultCode: 1, ResultDesc: "Rejected" }, 403);
  }
  const body: unknown = await c.req.json().catch(() => null);
  const outcome = await handleStkCallback(c.env.DB, body);
  console.log(`M-Pesa callback processed: ${outcome}`);
  // Always acknowledge valid deliveries so Safaricom doesn't keep retrying.
  return c.json({ ResultCode: 0, ResultDesc: "Accepted" });
});
