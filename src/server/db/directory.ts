import type {
  InquiryChannel,
  LeadView,
  MoveInService,
  ReportReason,
  SessionUser,
} from "@/lib/domain";
import { firstName } from "@/lib/format";

import { newId, nowIso, toBool } from "../util";

// --- Move-in services --------------------------------------------------------

export async function listServices(
  db: D1Database,
  filters: { category?: string | undefined; neighborhood?: string | undefined },
): Promise<MoveInService[]> {
  const { results } = await db
    .prepare(
      `SELECT id, business_name AS businessName, category, phone, neighborhood, description, rating,
              is_verified AS isVerified
       FROM move_in_services
       WHERE (?1 IS NULL OR category = ?1) AND (?2 IS NULL OR neighborhood = ?2)
       ORDER BY is_verified DESC, rating DESC, business_name`,
    )
    .bind(filters.category ?? null, filters.neighborhood ?? null)
    .all<Omit<MoveInService, "isVerified"> & { isVerified: number }>();
  return results.map((row) => ({ ...row, isVerified: toBool(row.isVerified) }));
}

// --- Inquiries (landlord leads) ----------------------------------------------

/** Who answers enquiries: the active assigned caretaker, otherwise the landlord. */
export async function getPropertyContact(
  db: D1Database,
  propertyId: string,
): Promise<{ title: string; name: string; phone: string } | null> {
  return db
    .prepare(
      `SELECT p.title, COALESCE(ct.full_name, l.full_name) AS name, COALESCE(ct.phone, l.phone) AS phone
       FROM properties p
       JOIN users l ON l.id = p.landlord_id
       LEFT JOIN users ct ON ct.id = p.caretaker_id AND ct.is_active = 1
       WHERE p.id = ? AND p.moderation_status = 'approved'`,
    )
    .bind(propertyId)
    .first<{ title: string; name: string; phone: string }>()
    .then((row) => (row ? { ...row, name: firstName(row.name) } : null));
}

export async function createInquiry(
  db: D1Database,
  inquiry: {
    propertyId: string;
    tenantId: string | null;
    name: string;
    phone: string;
    message: string;
    channel: InquiryChannel;
  },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO inquiries (id, property_id, tenant_id, name, phone, message, channel, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      newId(),
      inquiry.propertyId,
      inquiry.tenantId,
      inquiry.name,
      inquiry.phone,
      inquiry.message,
      inquiry.channel,
      nowIso(),
    )
    .run();
}

export async function listLeads(
  db: D1Database,
  user: SessionUser,
  limit = 50,
): Promise<LeadView[]> {
  const scope = user.role === "caretaker" ? "p.caretaker_id = ?" : "p.landlord_id = ?";
  const { results } = await db
    .prepare(
      `SELECT i.id, i.property_id AS propertyId, p.title AS propertyTitle, i.name, i.phone, i.message, i.channel,
              i.created_at AS createdAt
       FROM inquiries i JOIN properties p ON p.id = i.property_id
       WHERE ${scope} ORDER BY i.created_at DESC LIMIT ?`,
    )
    .bind(user.id, limit)
    .all<LeadView>();
  return results;
}

// --- Listing reports -----------------------------------------------------------

export async function createListingReport(
  db: D1Database,
  report: { propertyId: string; reporterId: string | null; reason: ReportReason; details: string },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO listing_reports (id, property_id, reporter_id, reason, details, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(newId(), report.propertyId, report.reporterId, report.reason, report.details, nowIso())
    .run();
}
