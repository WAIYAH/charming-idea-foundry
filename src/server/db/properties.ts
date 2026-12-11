import type {
  ManagedProperty,
  ModerationStatus,
  PropertyDetail,
  PropertyListResponse,
  PropertyStatus,
  PropertySummary,
  SessionUser,
} from "@/lib/domain";
import { firstName } from "@/lib/format";
import type { PropertyFilters, PropertyInput, PropertyUpdate } from "@/lib/validation";

import { escapeLike, makeSlug, newId, nowIso, toBool } from "../util";
import { withUniqueGuard } from "./errors";
import { groupMedia, MEDIA_ORDER, MEDIA_SELECT, type MediaRow } from "./media";

const PROPERTY_SELECT = `
  p.id, p.slug, p.title, p.neighborhood, p.house_type AS houseType, p.rent_kes AS rentKes,
  p.deposit_kes AS depositKes, p.viewing_fee_kes AS viewingFeeKes,
  p.walking_mins_uoem AS walkingMinsUoem, p.nearest_gate AS nearestGate,
  p.water_source AS waterSource, p.has_wifi AS hasWifi, p.is_token_meter AS isTokenMeter,
  p.status, p.created_at AS createdAt, p.updated_at AS updatedAt,
  l.is_verified AS isVerifiedLandlord,
  EXISTS (SELECT 1 FROM property_media v WHERE v.property_id = p.id AND v.media_type = 'video') AS hasVideo,
  c.id AS coverId, c.url AS coverUrl, c.width AS coverWidth, c.height AS coverHeight,
  c.alt_text AS coverAlt`;

const PROPERTY_FROM = `
  FROM properties p
  JOIN users l ON l.id = p.landlord_id
  LEFT JOIN property_media c ON c.property_id = p.id AND c.is_primary = 1`;

type PropertyRow = Omit<
  PropertySummary,
  "hasWifi" | "isTokenMeter" | "isVerifiedLandlord" | "hasVideo" | "cover"
> & {
  hasWifi: number;
  isTokenMeter: number;
  isVerifiedLandlord: number;
  hasVideo: number;
  coverId: string | null;
  coverUrl: string | null;
  coverWidth: number | null;
  coverHeight: number | null;
  coverAlt: string | null;
};

function toSummary(row: PropertyRow): PropertySummary {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    neighborhood: row.neighborhood,
    houseType: row.houseType,
    rentKes: row.rentKes,
    depositKes: row.depositKes,
    viewingFeeKes: row.viewingFeeKes,
    walkingMinsUoem: row.walkingMinsUoem,
    nearestGate: row.nearestGate,
    waterSource: row.waterSource,
    hasWifi: toBool(row.hasWifi),
    isTokenMeter: toBool(row.isTokenMeter),
    status: row.status,
    isVerifiedLandlord: toBool(row.isVerifiedLandlord),
    hasVideo: toBool(row.hasVideo),
    cover:
      row.coverId && row.coverUrl
        ? {
            id: row.coverId,
            url: row.coverUrl,
            mediaType: "image",
            width: row.coverWidth,
            height: row.coverHeight,
            altText: row.coverAlt ?? row.title,
            isPrimary: true,
            sortOrder: 0,
          }
        : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

const SORT_SQL: Record<PropertyFilters["sort"], string> = {
  newest: "p.created_at DESC",
  rent_asc: "p.rent_kes ASC",
  rent_desc: "p.rent_kes DESC",
  walk_asc: "p.walking_mins_uoem ASC",
};

/** Public search over approved listings. Every user value is a bound parameter. */
export async function searchProperties(
  db: D1Database,
  f: PropertyFilters,
): Promise<PropertyListResponse> {
  const where = ["p.moderation_status = 'approved'"];
  const params: (string | number)[] = [];
  const add = (sql: string, ...values: (string | number)[]) => {
    where.push(sql);
    params.push(...values);
  };

  if (f.neighborhood) add("p.neighborhood = ?", f.neighborhood);
  if (f.house_type) add("p.house_type = ?", f.house_type);
  if (f.max_rent) add("p.rent_kes <= ?", f.max_rent);
  if (f.max_walk) add("p.walking_mins_uoem <= ?", f.max_walk);
  if (f.gate) add("p.nearest_gate = ?", f.gate);
  if (f.water) add("p.water_source IN (?, 'both')", f.water);
  if (f.wifi) where.push("p.has_wifi = 1");
  if (f.token_meter) where.push("p.is_token_meter = 1");
  if (f.status !== "all") add("p.status = ?", f.status);
  if (f.q) {
    const like = `%${escapeLike(f.q)}%`;
    add("(p.title LIKE ? ESCAPE '\\' OR p.description LIKE ? ESCAPE '\\')", like, like);
  }

  const whereSql = where.join(" AND ");
  const offset = (f.page - 1) * f.page_size;
  const [count, rows] = await db.batch([
    db.prepare(`SELECT count(*) AS total FROM properties p WHERE ${whereSql}`).bind(...params),
    db
      .prepare(
        `SELECT ${PROPERTY_SELECT} ${PROPERTY_FROM} WHERE ${whereSql}
         ORDER BY ${SORT_SQL[f.sort]}, p.id LIMIT ? OFFSET ?`,
      )
      .bind(...params, f.page_size, offset),
  ]);
  const total = (count?.results[0] as { total: number } | undefined)?.total ?? 0;
  return {
    items: ((rows?.results ?? []) as PropertyRow[]).map(toSummary),
    total,
    page: f.page,
    pageSize: f.page_size,
  };
}

/** Approved listing for its public page, or null (pending/suspended listings 404). */
export async function getPublicPropertyBySlug(
  db: D1Database,
  slug: string,
): Promise<PropertyDetail | null> {
  const [detail, media] = await db.batch([
    db
      .prepare(
        `SELECT ${PROPERTY_SELECT}, p.description, p.views_count AS viewsCount,
                p.moderation_status AS moderationStatus, l.full_name AS landlordName,
                ct.full_name AS caretakerName, ct.is_verified AS caretakerVerified
         ${PROPERTY_FROM}
         LEFT JOIN users ct ON ct.id = p.caretaker_id AND ct.is_active = 1
         WHERE p.slug = ? AND p.moderation_status = 'approved'`,
      )
      .bind(slug),
    db
      .prepare(
        `SELECT ${MEDIA_SELECT} FROM property_media m JOIN properties p ON p.id = m.property_id
         WHERE p.slug = ? ORDER BY ${MEDIA_ORDER}`,
      )
      .bind(slug),
  ]);
  const row = detail?.results[0] as
    | (PropertyRow & {
        description: string;
        viewsCount: number;
        moderationStatus: ModerationStatus;
        landlordName: string;
        caretakerName: string | null;
        caretakerVerified: number | null;
      })
    | undefined;
  if (!row) return null;
  return {
    ...toSummary(row),
    description: row.description,
    viewsCount: row.viewsCount,
    moderationStatus: row.moderationStatus,
    media: groupMedia((media?.results ?? []) as MediaRow[]).get(row.id) ?? [],
    landlord: {
      firstName: firstName(row.landlordName),
      isVerified: toBool(row.isVerifiedLandlord),
    },
    caretaker: row.caretakerName
      ? { firstName: firstName(row.caretakerName), isVerified: toBool(row.caretakerVerified) }
      : null,
  };
}

export async function incrementViews(db: D1Database, propertyId: string): Promise<void> {
  await db
    .prepare(`UPDATE properties SET views_count = views_count + 1 WHERE id = ?`)
    .bind(propertyId)
    .run();
}

/** The fields authorization and business rules need. */
export type PropertyAccess = {
  id: string;
  slug: string;
  title: string;
  neighborhood: string;
  landlordId: string;
  caretakerId: string | null;
  status: PropertyStatus;
  moderationStatus: ModerationStatus;
  viewingFeeKes: number;
};

export async function getPropertyAccess(
  db: D1Database,
  propertyId: string,
): Promise<PropertyAccess | null> {
  return db
    .prepare(
      `SELECT id, slug, title, neighborhood, landlord_id AS landlordId, caretaker_id AS caretakerId, status,
              moderation_status AS moderationStatus, viewing_fee_kes AS viewingFeeKes
       FROM properties WHERE id = ?`,
    )
    .bind(propertyId)
    .first<PropertyAccess>();
}

/** Landlords see their own listings; caretakers see the ones assigned to them. */
function managedScope(user: SessionUser): { sql: string; param: string } {
  return user.role === "caretaker"
    ? { sql: "p.caretaker_id = ?", param: user.id }
    : { sql: "p.landlord_id = ?", param: user.id };
}

export async function listManagedProperties(
  db: D1Database,
  user: SessionUser,
): Promise<ManagedProperty[]> {
  const scope = managedScope(user);
  const [rows, media] = await db.batch([
    db
      .prepare(
        `SELECT ${PROPERTY_SELECT}, p.description, p.moderation_status AS moderationStatus,
                p.views_count AS viewsCount, p.caretaker_id AS caretakerId, ct.full_name AS caretakerName
         ${PROPERTY_FROM}
         LEFT JOIN users ct ON ct.id = p.caretaker_id
         WHERE ${scope.sql}
         ORDER BY p.created_at DESC`,
      )
      .bind(scope.param),
    db
      .prepare(
        `SELECT ${MEDIA_SELECT} FROM property_media m JOIN properties p ON p.id = m.property_id
         WHERE ${scope.sql} ORDER BY ${MEDIA_ORDER}`,
      )
      .bind(scope.param),
  ]);
  const mediaByProperty = groupMedia((media?.results ?? []) as MediaRow[]);
  return (
    (rows?.results ?? []) as (PropertyRow & {
      description: string;
      moderationStatus: ModerationStatus;
      viewsCount: number;
      caretakerId: string | null;
      caretakerName: string | null;
    })[]
  ).map((row) => ({
    ...toSummary(row),
    description: row.description,
    moderationStatus: row.moderationStatus,
    viewsCount: row.viewsCount,
    caretakerId: row.caretakerId,
    caretakerName: row.caretakerName,
    media: mediaByProperty.get(row.id) ?? [],
  }));
}

export async function createProperty(
  db: D1Database,
  landlord: SessionUser,
  input: PropertyInput,
): Promise<{ id: string; slug: string; moderationStatus: ModerationStatus }> {
  const id = newId();
  const slug = makeSlug(input.title);
  const now = nowIso();
  // Verified landlords publish straight away; others wait for an admin.
  const moderationStatus: ModerationStatus = landlord.isVerified ? "approved" : "pending";
  await withUniqueGuard(
    () =>
      db
        .prepare(
          `INSERT INTO properties (id, landlord_id, caretaker_id, title, slug, neighborhood, house_type, rent_kes,
                                   deposit_kes, viewing_fee_kes, walking_mins_uoem, nearest_gate, water_source,
                                   has_wifi, is_token_meter, status, moderation_status, description,
                                   created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'vacant', ?, ?, ?, ?)`,
        )
        .bind(
          id,
          landlord.id,
          input.caretakerId ?? null,
          input.title,
          slug,
          input.neighborhood,
          input.houseType,
          input.rentKes,
          input.depositKes,
          input.viewingFeeKes,
          input.walkingMinsUoem,
          input.nearestGate,
          input.waterSource,
          input.hasWifi ? 1 : 0,
          input.isTokenMeter ? 1 : 0,
          moderationStatus,
          input.description,
          now,
          now,
        )
        .run(),
    [{ column: "properties.slug", message: "Please try again — that link name was just taken." }],
  );
  return { id, slug, moderationStatus };
}

const UPDATE_COLUMNS: Record<Exclude<keyof PropertyUpdate, "caretakerId">, string> = {
  title: "title",
  neighborhood: "neighborhood",
  houseType: "house_type",
  rentKes: "rent_kes",
  depositKes: "deposit_kes",
  viewingFeeKes: "viewing_fee_kes",
  walkingMinsUoem: "walking_mins_uoem",
  nearestGate: "nearest_gate",
  waterSource: "water_source",
  hasWifi: "has_wifi",
  isTokenMeter: "is_token_meter",
  description: "description",
};

/**
 * Updates the given fields. The slug never changes, so shared links keep working.
 * `requireReview` sends an approved listing back to the admin queue (unverified landlords).
 */
export async function updateProperty(
  db: D1Database,
  propertyId: string,
  input: PropertyUpdate,
  options: { requireReview: boolean },
): Promise<void> {
  const sets: string[] = [];
  const params: (string | number | null)[] = [];
  for (const [key, column] of Object.entries(UPDATE_COLUMNS) as [
    keyof typeof UPDATE_COLUMNS,
    string,
  ][]) {
    const value = input[key];
    if (value === undefined) continue;
    sets.push(`${column} = ?`);
    params.push(typeof value === "boolean" ? (value ? 1 : 0) : value);
  }
  if (input.caretakerId !== undefined) {
    sets.push("caretaker_id = ?");
    params.push(input.caretakerId);
  }
  if (!sets.length) return;
  if (options.requireReview) {
    sets.push(
      "moderation_status = CASE moderation_status WHEN 'approved' THEN 'pending' ELSE moderation_status END",
    );
  }
  sets.push("updated_at = ?");
  params.push(nowIso());
  await db
    .prepare(`UPDATE properties SET ${sets.join(", ")} WHERE id = ?`)
    .bind(...params, propertyId)
    .run();
}

export async function listSavedProperties(
  db: D1Database,
  tenantId: string,
): Promise<PropertySummary[]> {
  const { results } = await db
    .prepare(
      `SELECT ${PROPERTY_SELECT} ${PROPERTY_FROM}
       JOIN saved_properties s ON s.property_id = p.id
       WHERE s.tenant_id = ? AND p.moderation_status = 'approved'
       ORDER BY s.created_at DESC`,
    )
    .bind(tenantId)
    .all<PropertyRow>();
  return results.map(toSummary);
}

export async function saveProperty(
  db: D1Database,
  tenantId: string,
  propertyId: string,
): Promise<void> {
  await db
    .prepare(
      `INSERT OR IGNORE INTO saved_properties (tenant_id, property_id, created_at) VALUES (?, ?, ?)`,
    )
    .bind(tenantId, propertyId, nowIso())
    .run();
}

export async function unsaveProperty(
  db: D1Database,
  tenantId: string,
  propertyId: string,
): Promise<void> {
  await db
    .prepare(`DELETE FROM saved_properties WHERE tenant_id = ? AND property_id = ?`)
    .bind(tenantId, propertyId)
    .run();
}

export async function setPropertyStatus(
  db: D1Database,
  propertyId: string,
  status: PropertyStatus,
): Promise<void> {
  await db
    .prepare(`UPDATE properties SET status = ?, updated_at = ? WHERE id = ?`)
    .bind(status, nowIso(), propertyId)
    .run();
}

/** Assigns exactly `propertyIds` (all owned by the landlord) to the caretaker. */
export async function assignCaretakerProperties(
  db: D1Database,
  landlordId: string,
  caretakerId: string,
  propertyIds: string[],
): Promise<void> {
  const now = nowIso();
  const statements = [
    db
      .prepare(
        `UPDATE properties SET caretaker_id = NULL, updated_at = ?
         WHERE landlord_id = ? AND caretaker_id = ?`,
      )
      .bind(now, landlordId, caretakerId),
    ...propertyIds.map((propertyId) =>
      db
        .prepare(
          `UPDATE properties SET caretaker_id = ?, updated_at = ? WHERE id = ? AND landlord_id = ?`,
        )
        .bind(caretakerId, now, propertyId, landlordId),
    ),
  ];
  await db.batch(statements);
}

export async function countOwnedProperties(
  db: D1Database,
  landlordId: string,
  ids: string[],
): Promise<number> {
  if (!ids.length) return 0;
  const row = await db
    .prepare(
      `SELECT count(*) AS n FROM properties
       WHERE landlord_id = ? AND id IN (SELECT value FROM json_each(?))`,
    )
    .bind(landlordId, JSON.stringify(ids))
    .first<{ n: number }>();
  return row?.n ?? 0;
}

export async function listPendingListings(
  db: D1Database,
): Promise<(PropertySummary & { landlordName: string })[]> {
  const { results } = await db
    .prepare(
      `SELECT ${PROPERTY_SELECT}, l.full_name AS landlordName ${PROPERTY_FROM}
       WHERE p.moderation_status = 'pending' ORDER BY p.created_at`,
    )
    .all<PropertyRow & { landlordName: string }>();
  return results.map((row) => ({ ...toSummary(row), landlordName: row.landlordName }));
}

/** Approves or suspends a listing and closes its open reports, atomically. */
export async function moderateProperty(
  db: D1Database,
  propertyId: string,
  status: "approved" | "suspended",
  adminId: string,
): Promise<boolean> {
  const now = nowIso();
  const [update] = await db.batch([
    db
      .prepare(`UPDATE properties SET moderation_status = ?, updated_at = ? WHERE id = ?`)
      .bind(status, now, propertyId),
    db
      .prepare(
        `UPDATE listing_reports SET status = ?, resolved_by = ?, resolved_at = ?
         WHERE property_id = ? AND status = 'open'`,
      )
      .bind(status === "suspended" ? "resolved" : "dismissed", adminId, now, propertyId),
  ]);
  return (update?.meta.changes ?? 0) === 1;
}

export async function listSitemapEntries(
  db: D1Database,
): Promise<{ slug: string; neighborhood: string; updatedAt: string }[]> {
  const { results } = await db
    .prepare(
      `SELECT slug, neighborhood, updated_at AS updatedAt FROM properties
       WHERE moderation_status = 'approved' ORDER BY updated_at DESC LIMIT 5000`,
    )
    .all<{ slug: string; neighborhood: string; updatedAt: string }>();
  return results;
}
