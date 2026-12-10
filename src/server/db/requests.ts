import type {
  HousingRequestView,
  MyHousingRequest,
  NeighborhoodSlug,
  RequestResponseView,
} from "@/lib/domain";
import { firstName } from "@/lib/format";

import { newId, nowIso, toBool } from "../util";

const REQUEST_SELECT = `
  SELECT r.id, u.full_name AS tenantName, r.neighborhood, r.house_type AS houseType,
         r.max_budget_kes AS maxBudgetKes, r.requirements, r.status, r.created_at AS createdAt,
         (SELECT count(*) FROM request_responses x WHERE x.request_id = r.id) AS responseCount
  FROM housing_requests r JOIN users u ON u.id = r.tenant_id`;

type RequestRow = Omit<HousingRequestView, "tenantFirstName"> & { tenantName: string };

// Public board: tenants appear by first name only.
const toView = ({ tenantName, ...row }: RequestRow): HousingRequestView => ({
  ...row,
  tenantFirstName: firstName(tenantName),
});

export async function listOpenRequests(
  db: D1Database,
  opts: { neighborhood?: NeighborhoodSlug | undefined; limit?: number } = {},
): Promise<HousingRequestView[]> {
  const { results } = await db
    .prepare(
      `${REQUEST_SELECT} WHERE r.status = 'open' AND (?1 IS NULL OR r.neighborhood = ?1)
       ORDER BY r.created_at DESC LIMIT ?2`,
    )
    .bind(opts.neighborhood ?? null, opts.limit ?? 50)
    .all<RequestRow>();
  return results.map(toView);
}

export async function createRequest(
  db: D1Database,
  tenantId: string,
  input: { neighborhood: string; houseType: string; maxBudgetKes: number; requirements: string },
): Promise<HousingRequestView> {
  const id = newId();
  await db
    .prepare(
      `INSERT INTO housing_requests (id, tenant_id, neighborhood, house_type, max_budget_kes, requirements, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      tenantId,
      input.neighborhood,
      input.houseType,
      input.maxBudgetKes,
      input.requirements,
      nowIso(),
    )
    .run();
  const row = await db.prepare(`${REQUEST_SELECT} WHERE r.id = ?`).bind(id).first<RequestRow>();
  if (!row) throw new Error(`Request ${id} vanished after insert`);
  return toView(row);
}

export async function markRequestFulfilled(
  db: D1Database,
  tenantId: string,
  requestId: string,
): Promise<boolean> {
  const result = await db
    .prepare(`UPDATE housing_requests SET status = 'fulfilled' WHERE id = ? AND tenant_id = ?`)
    .bind(requestId, tenantId)
    .run();
  return result.meta.changes === 1;
}

export async function requestIsOpen(db: D1Database, requestId: string): Promise<boolean> {
  const row = await db
    .prepare(`SELECT 1 AS open FROM housing_requests WHERE id = ? AND status = 'open'`)
    .bind(requestId)
    .first();
  return row !== null;
}

export async function listMyRequests(
  db: D1Database,
  tenantId: string,
): Promise<MyHousingRequest[]> {
  const [requests, responses] = await db.batch([
    db.prepare(`${REQUEST_SELECT} WHERE r.tenant_id = ? ORDER BY r.created_at DESC`).bind(tenantId),
    db
      .prepare(
        `SELECT x.id, x.request_id AS requestId, l.full_name AS landlordName, l.is_verified AS landlordVerified,
                l.phone AS landlordPhone, p.slug AS propertySlug, p.title AS propertyTitle,
                p.neighborhood AS propertyNeighborhood, p.rent_kes AS propertyRentKes,
                x.message, x.created_at AS createdAt
         FROM request_responses x
         JOIN housing_requests r ON r.id = x.request_id
         JOIN users l ON l.id = x.landlord_id
         LEFT JOIN properties p ON p.id = x.property_id AND p.moderation_status = 'approved'
         WHERE r.tenant_id = ?
         ORDER BY x.created_at DESC`,
      )
      .bind(tenantId),
  ]);
  const byRequest = new Map<string, RequestResponseView[]>();
  for (const row of (responses?.results ?? []) as {
    id: string;
    requestId: string;
    landlordName: string;
    landlordVerified: number;
    landlordPhone: string;
    propertySlug: string | null;
    propertyTitle: string | null;
    propertyNeighborhood: NeighborhoodSlug | null;
    propertyRentKes: number | null;
    message: string;
    createdAt: string;
  }[]) {
    const list = byRequest.get(row.requestId) ?? [];
    list.push({
      id: row.id,
      requestId: row.requestId,
      landlord: {
        firstName: firstName(row.landlordName),
        isVerified: toBool(row.landlordVerified),
        phone: row.landlordPhone,
      },
      property:
        row.propertySlug &&
        row.propertyTitle &&
        row.propertyNeighborhood &&
        row.propertyRentKes !== null
          ? {
              slug: row.propertySlug,
              title: row.propertyTitle,
              neighborhood: row.propertyNeighborhood,
              rentKes: row.propertyRentKes,
            }
          : null,
      message: row.message,
      createdAt: row.createdAt,
    });
    byRequest.set(row.requestId, list);
  }
  return ((requests?.results ?? []) as RequestRow[]).map((row) => ({
    ...toView(row),
    responses: byRequest.get(row.id) ?? [],
  }));
}

/** One response per landlord per request; responding again updates it. */
export async function upsertResponse(
  db: D1Database,
  landlordId: string,
  requestId: string,
  input: { propertyId: string | null; message: string },
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO request_responses (id, request_id, landlord_id, property_id, message, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (request_id, landlord_id)
       DO UPDATE SET property_id = excluded.property_id, message = excluded.message, created_at = excluded.created_at`,
    )
    .bind(newId(), requestId, landlordId, input.propertyId, input.message, nowIso())
    .run();
}

/** Open requests in areas and home types where this landlord has listings. */
export async function listMatchingRequests(
  db: D1Database,
  landlordId: string,
): Promise<HousingRequestView[]> {
  const { results } = await db
    .prepare(
      `${REQUEST_SELECT}
       WHERE r.status = 'open' AND EXISTS (
         SELECT 1 FROM properties p
         WHERE p.landlord_id = ? AND p.moderation_status = 'approved'
           AND p.neighborhood = r.neighborhood AND p.house_type = r.house_type)
       ORDER BY r.created_at DESC LIMIT 20`,
    )
    .bind(landlordId)
    .all<RequestRow>();
  return results.map(toView);
}
