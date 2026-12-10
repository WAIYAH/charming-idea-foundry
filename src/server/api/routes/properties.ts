import { Hono } from "hono";

import type { SessionUser } from "@/lib/domain";
import { whatsappUrl } from "@/lib/format";
import { propertyJsonLd } from "@/lib/seo";
import {
  inquirySchema,
  listingReportSchema,
  propertyFiltersSchema,
  propertyInputSchema,
  propertyStatusSchema,
  propertyUpdateSchema,
} from "@/lib/validation";

import { publicBaseUrl } from "../../config";
import { logSearch } from "../../db/analytics";
import { createInquiry, createListingReport, getPropertyContact } from "../../db/directory";
import {
  createProperty,
  getPropertyAccess,
  getPublicPropertyBySlug,
  incrementViews,
  searchProperties,
  setPropertyStatus,
  updateProperty,
  type PropertyAccess,
} from "../../db/properties";
import { findCaretakerOf } from "../../db/users";
import { ApiError, forbidden, notFound, parseJson, parseQuery } from "../../http";
import { cancelToursForTakenProperty } from "../../services/tours";
import { requireRole } from "../middleware/auth";
import type { AppBindings } from "../types";

const BOT_PATTERN = /bot|crawler|spider|crawling|slurp|facebookexternalhit|whatsapp|preview/i;

export function isBot(userAgent: string | undefined): boolean {
  return !userAgent || BOT_PATTERN.test(userAgent);
}

/** The listing if this landlord owns it; 404 otherwise so ids can't be probed. */
export async function ownedProperty(
  db: D1Database,
  landlord: SessionUser,
  propertyId: string,
): Promise<PropertyAccess> {
  const property = await getPropertyAccess(db, propertyId);
  if (!property || property.landlordId !== landlord.id) throw notFound("Listing");
  return property;
}

async function assertAssignableCaretaker(
  db: D1Database,
  landlordId: string,
  caretakerId: string,
): Promise<void> {
  const caretaker = await findCaretakerOf(db, landlordId, caretakerId);
  if (!caretaker || !caretaker.isActive) {
    const message = "Choose one of your active caretakers.";
    throw new ApiError(400, "VALIDATION_FAILED", message, { caretakerId: message });
  }
}

export const propertyRoutes = new Hono<AppBindings>()
  // --- Public ---------------------------------------------------------------
  .get("/", async (c) => {
    const filters = parseQuery(c, propertyFiltersSchema);
    const result = await searchProperties(c.env.DB, filters);
    c.executionCtx.waitUntil(logSearch(c.env.DB, filters).catch((e) => console.error(e)));
    return c.json(result);
  })

  .get("/:slug", async (c) => {
    const property = await getPublicPropertyBySlug(c.env.DB, c.req.param("slug"));
    if (!property) throw notFound("Listing");
    if (!isBot(c.req.header("user-agent"))) {
      c.executionCtx.waitUntil(
        incrementViews(c.env.DB, property.id).catch((e) => console.error(e)),
      );
    }
    return c.json({ property, jsonLd: propertyJsonLd(property, publicBaseUrl(c.env, c.req.url)) });
  })

  .post("/:id/inquiries", async (c) => {
    const input = await parseJson(c, inquirySchema);
    const propertyId = c.req.param("id");
    const contact = await getPropertyContact(c.env.DB, propertyId);
    if (!contact) throw notFound("Listing");
    const user = c.get("user");
    await createInquiry(c.env.DB, {
      propertyId,
      tenantId: user?.role === "tenant" ? user.id : null,
      ...input,
    });
    const text =
      `Hi ${contact.name}, I found "${contact.title}" on CribLink Embu. ${input.message}`.trim();
    return c.json(
      { whatsappUrl: whatsappUrl(contact.phone, text), contactName: contact.name },
      201,
    );
  })

  .post("/:id/reports", async (c) => {
    const input = await parseJson(c, listingReportSchema);
    const property = await getPropertyAccess(c.env.DB, c.req.param("id"));
    if (!property || property.moderationStatus === "suspended") throw notFound("Listing");
    await createListingReport(c.env.DB, {
      propertyId: property.id,
      reporterId: c.get("user")?.id ?? null,
      ...input,
    });
    return c.json({ ok: true }, 201);
  })

  // --- Landlord management ------------------------------------------------------
  .post("/", async (c) => {
    const landlord = requireRole(c, "landlord");
    const input = await parseJson(c, propertyInputSchema);
    if (input.caretakerId)
      await assertAssignableCaretaker(c.env.DB, landlord.id, input.caretakerId);
    return c.json(await createProperty(c.env.DB, landlord, input), 201);
  })

  .patch("/:id", async (c) => {
    const landlord = requireRole(c, "landlord");
    const property = await ownedProperty(c.env.DB, landlord, c.req.param("id"));
    const input = await parseJson(c, propertyUpdateSchema);
    if (input.caretakerId)
      await assertAssignableCaretaker(c.env.DB, landlord.id, input.caretakerId);
    // Edits by unverified landlords go back to the review queue so an approved listing
    // can't be quietly turned into a scam.
    await updateProperty(c.env.DB, property.id, input, { requireReview: !landlord.isVerified });
    return c.json({ ok: true });
  })

  /** Instant Vacant/Taken toggle for the landlord or a permitted caretaker. */
  .patch("/:id/status", async (c) => {
    const user = requireRole(c, "landlord", "caretaker");
    const property = await getPropertyAccess(c.env.DB, c.req.param("id"));
    const isOwner = user.role === "landlord" && property?.landlordId === user.id;
    const isAssigned = user.role === "caretaker" && property?.caretakerId === user.id;
    if (!property || (!isOwner && !isAssigned)) throw notFound("Listing");
    if (isAssigned && !user.canUpdateVacancy) {
      throw forbidden("Your landlord hasn't allowed you to change vacancy status.");
    }
    const { status } = await parseJson(c, propertyStatusSchema);
    await setPropertyStatus(c.env.DB, property.id, status);
    const cancelledTours =
      status === "taken" ? await cancelToursForTakenProperty(c.env.DB, property.id, user.id) : 0;
    return c.json({ status, cancelledTours });
  });
