import { Hono } from "hono";

import type { LandlordOverview, TenantOverview } from "@/lib/domain";
import { caretakerCreateSchema, caretakerUpdateSchema } from "@/lib/validation";

import { hashPassword } from "../../auth/password";
import { mpesaMode } from "../../config";
import { countLeadsSince, getFinanceSummary } from "../../db/analytics";
import { listLeads } from "../../db/directory";
import {
  assignCaretakerProperties,
  countOwnedProperties,
  getPropertyAccess,
  listManagedProperties,
  listSavedProperties,
  saveProperty,
  unsaveProperty,
} from "../../db/properties";
import { listMatchingRequests, listMyRequests } from "../../db/requests";
import { listTours } from "../../db/tours";
import { createUser, findCaretakerOf, listCaretakers, updateCaretakerFlags } from "../../db/users";
import { ApiError, forbidden, notFound, parseJson } from "../../http";
import { requireRole } from "../middleware/auth";
import type { AppBindings } from "../types";

/** Mounted at /api/tenant. */
export const tenantRoutes = new Hono<AppBindings>().get("/overview", async (c) => {
  const tenant = requireRole(c, "tenant");
  const [saved, tours, requests] = await Promise.all([
    listSavedProperties(c.env.DB, tenant.id),
    listTours(c.env.DB, { column: "tenant_id", id: tenant.id }),
    listMyRequests(c.env.DB, tenant.id),
  ]);
  return c.json({
    saved,
    tours,
    requests,
    paymentsSimulated: mpesaMode(c.env) === "mock",
  } satisfies TenantOverview);
});

/** Saved cribs, mounted at /api/saved. */
export const savedRoutes = new Hono<AppBindings>()
  .get("/", async (c) => {
    const tenant = requireRole(c, "tenant");
    return c.json({ items: await listSavedProperties(c.env.DB, tenant.id) });
  })
  .put("/:propertyId", async (c) => {
    const tenant = requireRole(c, "tenant");
    const property = await getPropertyAccess(c.env.DB, c.req.param("propertyId"));
    if (!property || property.moderationStatus !== "approved") throw notFound("Listing");
    await saveProperty(c.env.DB, tenant.id, property.id);
    return c.json({ saved: true });
  })
  .delete("/:propertyId", async (c) => {
    const tenant = requireRole(c, "tenant");
    await unsaveProperty(c.env.DB, tenant.id, c.req.param("propertyId"));
    return c.json({ saved: false });
  });

/** Mounted at /api/landlord. Caretakers get the same view, scoped to their properties. */
export const landlordRoutes = new Hono<AppBindings>().get("/overview", async (c) => {
  const user = requireRole(c, "landlord", "caretaker");
  const scope =
    user.role === "caretaker"
      ? ({ column: "caretaker_id", id: user.id } as const)
      : ({ column: "landlord_id", id: user.id } as const);
  const [properties, tours, leads, matchingRequests, leads30d] = await Promise.all([
    listManagedProperties(c.env.DB, user),
    listTours(c.env.DB, scope),
    listLeads(c.env.DB, user),
    user.role === "landlord" ? listMatchingRequests(c.env.DB, user.id) : Promise.resolve([]),
    countLeadsSince(c.env.DB, scope, 30),
  ]);
  const now = Date.now();
  const overview: LandlordOverview = {
    properties,
    tours,
    leads,
    matchingRequests,
    kpis: {
      listings: properties.length,
      vacant: properties.filter((p) => p.status === "vacant").length,
      upcomingTours: tours.filter(
        (t) =>
          (t.status === "pending" || t.status === "confirmed") && Date.parse(t.scheduledAt) > now,
      ).length,
      leads30d,
      views: properties.reduce((sum, p) => sum + p.viewsCount, 0),
    },
  };
  return c.json(overview);
});

/** Caretaker management, mounted at /api/caretakers (landlords only). */
export const caretakerRoutes = new Hono<AppBindings>()
  .get("/", async (c) => {
    const landlord = requireRole(c, "landlord");
    return c.json({ items: await listCaretakers(c.env.DB, landlord.id) });
  })

  .post("/", async (c) => {
    const landlord = requireRole(c, "landlord");
    const input = await parseJson(c, caretakerCreateSchema);
    const id = await createUser(c.env.DB, {
      fullName: input.fullName,
      phone: input.phone,
      email: null,
      role: "caretaker",
      landlordId: landlord.id,
      passwordHash: await hashPassword(input.password),
      canUpdateVacancy: input.canUpdateVacancy,
      canHostTours: input.canHostTours,
    });
    const created = (await listCaretakers(c.env.DB, landlord.id)).find((ct) => ct.id === id);
    return c.json(created, 201);
  })

  .patch("/:id", async (c) => {
    const landlord = requireRole(c, "landlord");
    const caretaker = await findCaretakerOf(c.env.DB, landlord.id, c.req.param("id"));
    if (!caretaker) throw notFound("Caretaker");
    const input = await parseJson(c, caretakerUpdateSchema);
    await updateCaretakerFlags(c.env.DB, caretaker.id, input);
    if (input.propertyIds) {
      const unique = [...new Set(input.propertyIds)];
      if ((await countOwnedProperties(c.env.DB, landlord.id, unique)) !== unique.length) {
        throw new ApiError(400, "VALIDATION_FAILED", "You can only assign your own listings.", {
          propertyIds: "You can only assign your own listings.",
        });
      }
      await assignCaretakerProperties(c.env.DB, landlord.id, caretaker.id, unique);
    }
    return c.json(
      (await listCaretakers(c.env.DB, landlord.id)).find((ct) => ct.id === caretaker.id),
    );
  });

/** Money & payouts, mounted at /api/finance. */
export const financeRoutes = new Hono<AppBindings>().get("/summary", async (c) => {
  const user = requireRole(c, "landlord", "admin");
  if (user.role !== "landlord" && user.role !== "admin") throw forbidden();
  return c.json(
    await getFinanceSummary(c.env.DB, user.role === "admin" ? "platform" : { landlordId: user.id }),
  );
});
