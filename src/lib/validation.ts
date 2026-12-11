import { z } from "zod";

import {
  GATES,
  HOUSE_TYPES,
  INQUIRY_CHANNELS,
  NEIGHBORHOOD_SLUGS,
  PROPERTY_SORTS,
  PROPERTY_STATUSES,
  REPORT_REASONS,
  TOUR_TYPES,
  WATER_SOURCES,
} from "./domain";
import { normalizeKenyanPhone } from "./format";

export const phoneSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const phone = normalizeKenyanPhone(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "Enter a Kenyan mobile number, e.g. 0712 345 678." });
      return z.NEVER;
    }
    return phone;
  });

const fullName = z.string().trim().min(2, "Enter your full name.").max(80);
const password = z.string().min(8, "Use at least 8 characters.").max(128);
const kes = (min: number, max: number) =>
  z.coerce.number().int("Whole shillings only.").min(min).max(max);
const id = z.string().trim().min(1).max(64);

export const registerSchema = z.object({
  fullName,
  phone: phoneSchema,
  email: z
    .union([z.literal(""), z.email("Enter a valid email address.")])
    .optional()
    .transform((value) => (value ? value.toLowerCase() : null)),
  password,
  role: z.enum(["tenant", "landlord"]),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Enter your phone number or email.").max(120),
  password: z.string().min(1, "Enter your password.").max(128),
});

// Query strings carry "true"/"1"; router search state and server-function calls carry booleans.
const queryBool = z.union([
  z.boolean(),
  z.enum(["true", "false", "1", "0"]).transform((v) => v === "true" || v === "1"),
]);

/** Query-string filters for GET /api/properties (and the home page URL). */
export const propertyFiltersSchema = z.object({
  neighborhood: z.enum(NEIGHBORHOOD_SLUGS).optional(),
  house_type: z.enum(HOUSE_TYPES).optional(),
  max_rent: kes(500, 300_000).optional(),
  max_walk: z.coerce.number().int().min(1).max(120).optional(),
  gate: z.enum(GATES).optional(),
  water: z.enum(["borehole", "county"]).optional(),
  wifi: queryBool.optional(),
  token_meter: queryBool.optional(),
  status: z.enum(["vacant", "taken", "all"]).default("vacant"),
  q: z.string().trim().max(80).optional(),
  sort: z.enum(PROPERTY_SORTS).default("newest"),
  page: z.coerce.number().int().min(1).max(500).default(1),
  page_size: z.coerce.number().int().min(1).max(48).default(12),
});
export type PropertyFilters = z.output<typeof propertyFiltersSchema>;

export const propertyInputSchema = z.object({
  title: z.string().trim().min(8, "Use at least 8 characters.").max(100),
  neighborhood: z.enum(NEIGHBORHOOD_SLUGS),
  houseType: z.enum(HOUSE_TYPES),
  rentKes: kes(500, 300_000),
  depositKes: kes(0, 1_000_000),
  viewingFeeKes: kes(0, 5_000),
  walkingMinsUoem: z.coerce.number().int().min(1).max(120),
  nearestGate: z.enum(GATES),
  waterSource: z.enum(WATER_SOURCES),
  hasWifi: z.boolean(),
  isTokenMeter: z.boolean(),
  description: z.string().trim().max(4000),
  caretakerId: id.nullable().optional(),
});
export type PropertyInput = z.output<typeof propertyInputSchema>;
export const propertyUpdateSchema = propertyInputSchema.partial();
export type PropertyUpdate = z.output<typeof propertyUpdateSchema>;

export const propertyStatusSchema = z.object({ status: z.enum(PROPERTY_STATUSES) });

export const housingRequestSchema = z.object({
  neighborhood: z.enum(NEIGHBORHOOD_SLUGS),
  houseType: z.enum(HOUSE_TYPES),
  maxBudgetKes: kes(500, 300_000),
  requirements: z.string().trim().max(1000).default(""),
});

export const requestStatusSchema = z.object({ status: z.literal("fulfilled") });

export const requestResponseSchema = z.object({
  propertyId: id.nullable().optional(),
  message: z.string().trim().min(2, "Write a short message.").max(1000),
});

export const tourBookingSchema = z.object({
  propertyId: id,
  tourType: z.enum(TOUR_TYPES),
  scheduledAt: z.iso.datetime({ message: "Pick a valid date and time." }),
  mpesaPhone: phoneSchema.optional(),
});

export const tourUpdateSchema = z.object({
  status: z.enum(["confirmed", "completed", "cancelled"]),
  meetingUrl: z
    .url("Enter a full link.")
    .refine((url) => url.startsWith("https://"), "Use an https:// link.")
    .nullable()
    .optional(),
  note: z.string().trim().max(300).optional(),
});

export const disputeSchema = z.object({
  reason: z.string().trim().min(10, "Tell us what went wrong (10+ characters).").max(1000),
});

/** What the tenant "does" on the simulated M-Pesa prompt (mock mode only). */
export const simulatePaymentSchema = z.object({ outcome: z.enum(["paid", "cancelled"]) });

export const inquirySchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  phone: phoneSchema,
  message: z.string().trim().max(1000).default(""),
  channel: z.enum(INQUIRY_CHANNELS),
});

export const listingReportSchema = z.object({
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().max(1000).default(""),
});

export const caretakerCreateSchema = z.object({
  fullName,
  phone: phoneSchema,
  password,
  canUpdateVacancy: z.boolean().default(true),
  canHostTours: z.boolean().default(true),
});

export const caretakerUpdateSchema = z.object({
  isActive: z.boolean().optional(),
  canUpdateVacancy: z.boolean().optional(),
  canHostTours: z.boolean().optional(),
  propertyIds: z.array(id).max(100).optional(),
});

export const mediaUploadQuerySchema = z.object({
  propertyId: id,
  kind: z.enum(["image", "video"]),
  width: z.coerce.number().int().min(1).max(20_000).optional(),
  height: z.coerce.number().int().min(1).max(20_000).optional(),
  alt: z.string().trim().max(200).default(""),
});

export const mediaUpdateSchema = z.object({
  isPrimary: z.literal(true).optional(),
  sortOrder: z.coerce.number().int().min(0).max(100).optional(),
  altText: z.string().trim().max(200).optional(),
});

export const verifyUserSchema = z.object({ isVerified: z.boolean() });

export const moderationSchema = z.object({
  status: z.enum(["approved", "suspended"]),
  note: z.string().trim().max(500).default(""),
});

export const escrowActionSchema = z.object({
  action: z.enum(["release", "refund"]),
  note: z.string().trim().min(3, "Add a short note for the ledger.").max(500),
});
