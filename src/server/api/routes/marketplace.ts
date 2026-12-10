import { Hono } from "hono";
import { z } from "zod";

import { NEIGHBORHOOD_SLUGS, SERVICE_CATEGORIES } from "@/lib/domain";
import { housingRequestSchema, requestResponseSchema, requestStatusSchema } from "@/lib/validation";

import { listServices } from "../../db/directory";
import { getPropertyAccess } from "../../db/properties";
import {
  createRequest,
  listOpenRequests,
  markRequestFulfilled,
  requestIsOpen,
  upsertResponse,
} from "../../db/requests";
import { ApiError, conflict, notFound, parseJson, parseQuery } from "../../http";
import { requireRole } from "../middleware/auth";
import type { AppBindings } from "../types";

/** House-hunter requests (reverse marketplace), mounted at /api/requests. */
export const requestRoutes = new Hono<AppBindings>()
  .get("/", async (c) => {
    const { neighborhood } = parseQuery(
      c,
      z.object({ neighborhood: z.enum(NEIGHBORHOOD_SLUGS).optional() }),
    );
    return c.json({ items: await listOpenRequests(c.env.DB, { neighborhood }) });
  })

  .post("/", async (c) => {
    const tenant = requireRole(c, "tenant");
    const input = await parseJson(c, housingRequestSchema);
    return c.json(await createRequest(c.env.DB, tenant.id, input), 201);
  })

  .patch("/:id", async (c) => {
    const tenant = requireRole(c, "tenant");
    await parseJson(c, requestStatusSchema);
    if (!(await markRequestFulfilled(c.env.DB, tenant.id, c.req.param("id"))))
      throw notFound("Request");
    return c.json({ ok: true });
  })

  .post("/:id/responses", async (c) => {
    const landlord = requireRole(c, "landlord");
    const requestId = c.req.param("id");
    const input = await parseJson(c, requestResponseSchema);
    if (!(await requestIsOpen(c.env.DB, requestId)))
      throw conflict("This request is no longer open.");
    if (input.propertyId) {
      const property = await getPropertyAccess(c.env.DB, input.propertyId);
      if (
        !property ||
        property.landlordId !== landlord.id ||
        property.moderationStatus !== "approved"
      ) {
        const message = "Pick one of your published listings.";
        throw new ApiError(400, "VALIDATION_FAILED", message, { propertyId: message });
      }
    }
    await upsertResponse(c.env.DB, landlord.id, requestId, {
      propertyId: input.propertyId ?? null,
      message: input.message,
    });
    return c.json({ ok: true }, 201);
  });

/** Move-in services directory, mounted at /api/services. */
export const serviceRoutes = new Hono<AppBindings>().get("/", async (c) => {
  const filters = parseQuery(
    c,
    z.object({
      category: z.enum(SERVICE_CATEGORIES).optional(),
      neighborhood: z.enum(NEIGHBORHOOD_SLUGS).optional(),
    }),
  );
  return c.json({ items: await listServices(c.env.DB, filters) });
});
