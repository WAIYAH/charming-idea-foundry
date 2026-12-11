import { Hono } from "hono";

import { escrowActionSchema, moderationSchema, verifyUserSchema } from "@/lib/validation";

import { getAdminReports, getModerationQueue } from "../../db/analytics";
import { findEscrow, transitionEscrow } from "../../db/escrow";
import { moderateProperty } from "../../db/properties";
import { setUserVerified } from "../../db/users";
import { notFound, parseJson } from "../../http";
import { requireRole } from "../middleware/auth";
import type { AppBindings } from "../types";

/** Admin, finance and reports, mounted at /api/admin. Every route requires the admin role. */
export const adminRoutes = new Hono<AppBindings>()
  .use("*", async (c, next) => {
    requireRole(c, "admin");
    await next();
  })

  .get("/reports", async (c) => c.json(await getAdminReports(c.env.DB)))

  .get("/moderation", async (c) => c.json(await getModerationQueue(c.env.DB)))

  /** Grants or removes the verified trust badge for a landlord or caretaker. */
  .patch("/verify/:userId", async (c) => {
    const { isVerified } = await parseJson(c, verifyUserSchema);
    if (!(await setUserVerified(c.env.DB, c.req.param("userId"), isVerified)))
      throw notFound("Landlord or caretaker");
    return c.json({ isVerified });
  })

  .patch("/properties/:id/moderation", async (c) => {
    const admin = requireRole(c, "admin");
    const { status } = await parseJson(c, moderationSchema);
    if (!(await moderateProperty(c.env.DB, c.req.param("id"), status, admin.id)))
      throw notFound("Listing");
    return c.json({ moderationStatus: status });
  })

  /** Resolves a held or disputed viewing fee: release to the landlord or refund the tenant. */
  .patch("/escrow/:txId", async (c) => {
    const admin = requireRole(c, "admin");
    const { action, note } = await parseJson(c, escrowActionSchema);
    const escrow = await findEscrow(c.env.DB, { id: c.req.param("txId") });
    if (!escrow) throw notFound("Payment");
    await transitionEscrow(c.env.DB, {
      escrow,
      to: action === "release" ? "released" : "refunded",
      actorUserId: admin.id,
      note: `Admin: ${note}`,
    });
    return c.json({ status: action === "release" ? "released" : "refunded" });
  });
