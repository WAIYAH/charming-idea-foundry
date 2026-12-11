import {
  ESCROW_STATUSES,
  NEIGHBORHOOD_SLUGS,
  type AdminReports,
  type EscrowStatus,
  type FinanceSummary,
  type FinanceTransaction,
  type HouseType,
  type ModerationQueue,
  type NeighborhoodSlug,
  type NeighborhoodStats,
  type ReportReason,
  type Role,
} from "@/lib/domain";
import type { PropertyFilters } from "@/lib/validation";

import { listPendingListings } from "./properties";

const DAY_MS = 24 * 60 * 60 * 1000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS).toISOString();
const rows = <T>(result: D1Result | undefined) => (result?.results ?? []) as T[];

/** Records a filtered search (first page only) for the demand report. No personal data. */
export async function logSearch(db: D1Database, f: PropertyFilters): Promise<void> {
  if (f.page !== 1 || !(f.neighborhood || f.house_type || f.max_rent)) return;
  await db
    .prepare(`INSERT INTO search_events (neighborhood, house_type, max_rent_kes) VALUES (?, ?, ?)`)
    .bind(f.neighborhood ?? null, f.house_type ?? null, f.max_rent ?? null)
    .run();
}

/** Supply, demand and rent per neighborhood (all six areas, zero-filled). */
export async function getNeighborhoodStats(db: D1Database): Promise<NeighborhoodStats[]> {
  const [supply, searches, requests] = await db.batch([
    db.prepare(
      `SELECT neighborhood, count(*) AS listings, SUM(status = 'vacant') AS vacant, SUM(status = 'taken') AS taken,
              CAST(ROUND(AVG(rent_kes)) AS INTEGER) AS avgRentKes, MIN(walking_mins_uoem) AS minWalkMins,
              MAX(walking_mins_uoem) AS maxWalkMins, SUM(views_count) AS views
       FROM properties WHERE moderation_status = 'approved' GROUP BY neighborhood`,
    ),
    db
      .prepare(
        `SELECT neighborhood, count(*) AS n FROM search_events
         WHERE created_at >= ? AND neighborhood IS NOT NULL GROUP BY neighborhood`,
      )
      .bind(daysAgo(30)),
    db.prepare(
      `SELECT neighborhood, count(*) AS n FROM housing_requests WHERE status = 'open' GROUP BY neighborhood`,
    ),
  ]);
  type SupplyRow = Omit<NeighborhoodStats, "occupancyRate" | "searches30d" | "openRequests">;
  const supplyBy = new Map(rows<SupplyRow>(supply).map((r) => [r.neighborhood, r]));
  const countBy = (result: D1Result | undefined) =>
    new Map(rows<{ neighborhood: string; n: number }>(result).map((r) => [r.neighborhood, r.n]));
  const searchesBy = countBy(searches);
  const requestsBy = countBy(requests);

  return NEIGHBORHOOD_SLUGS.map((slug) => {
    const s = supplyBy.get(slug);
    const listings = s?.listings ?? 0;
    const taken = s?.taken ?? 0;
    return {
      neighborhood: slug,
      listings,
      vacant: s?.vacant ?? 0,
      taken,
      occupancyRate: listings ? taken / listings : 0,
      avgRentKes: s?.avgRentKes ?? null,
      minWalkMins: s?.minWalkMins ?? null,
      maxWalkMins: s?.maxWalkMins ?? null,
      searches30d: searchesBy.get(slug) ?? 0,
      openRequests: requestsBy.get(slug) ?? 0,
      views: s?.views ?? 0,
    };
  });
}

function emptyEscrowTotals() {
  return Object.fromEntries(ESCROW_STATUSES.map((s) => [s, { count: 0, amountKes: 0 }])) as Record<
    EscrowStatus,
    { count: number; amountKes: number }
  >;
}

export async function getAdminReports(db: D1Database): Promise<AdminReports> {
  const [neighborhoods, [users, rentByType, rentTrend, escrow, revenue]] = await Promise.all([
    getNeighborhoodStats(db),
    db.batch([
      db.prepare(`SELECT role, count(*) AS n FROM users WHERE is_active = 1 GROUP BY role`),
      db.prepare(
        `SELECT neighborhood, house_type AS houseType, CAST(ROUND(AVG(rent_kes)) AS INTEGER) AS avgRentKes,
                count(*) AS listings
         FROM properties WHERE moderation_status = 'approved'
         GROUP BY neighborhood, house_type ORDER BY neighborhood, avgRentKes`,
      ),
      db
        .prepare(
          `SELECT substr(created_at, 1, 7) AS month, neighborhood,
                  CAST(ROUND(AVG(rent_kes)) AS INTEGER) AS avgRentKes, count(*) AS listings
           FROM properties WHERE moderation_status = 'approved' AND created_at >= ?
           GROUP BY month, neighborhood ORDER BY month, neighborhood`,
        )
        .bind(daysAgo(183)),
      db.prepare(
        `SELECT status, count(*) AS count, SUM(amount_kes) AS amountKes FROM escrow_transactions GROUP BY status`,
      ),
      db.prepare(
        `SELECT COALESCE(SUM(platform_fee_kes), 0) AS revenue FROM escrow_transactions WHERE status = 'released'`,
      ),
    ]),
  ]);

  const roleCount = new Map(rows<{ role: Role; n: number }>(users).map((r) => [r.role, r.n]));
  const byStatus = emptyEscrowTotals();
  for (const r of rows<{ status: EscrowStatus; count: number; amountKes: number }>(escrow)) {
    byStatus[r.status] = { count: r.count, amountKes: r.amountKes };
  }
  const total = (key: "listings" | "vacant" | "taken" | "searches30d" | "openRequests") =>
    neighborhoods.reduce((sum, n) => sum + n[key], 0);
  const approvedListings = total("listings");

  return {
    kpis: {
      approvedListings,
      vacant: total("vacant"),
      taken: total("taken"),
      occupancyRate: approvedListings ? total("taken") / approvedListings : 0,
      tenants: roleCount.get("tenant") ?? 0,
      landlords: roleCount.get("landlord") ?? 0,
      caretakers: roleCount.get("caretaker") ?? 0,
      searches30d: total("searches30d"),
      openRequests: total("openRequests"),
    },
    neighborhoods,
    rentByType: rows<{
      neighborhood: NeighborhoodSlug;
      houseType: HouseType;
      avgRentKes: number;
      listings: number;
    }>(rentByType),
    rentTrend: rows<{
      month: string;
      neighborhood: NeighborhoodSlug;
      avgRentKes: number;
      listings: number;
    }>(rentTrend),
    escrow: { byStatus, platformRevenueKes: rows<{ revenue: number }>(revenue)[0]?.revenue ?? 0 },
  };
}

export async function getModerationQueue(db: D1Database): Promise<ModerationQueue> {
  const [pendingListings, [users, reports, disputes]] = await Promise.all([
    listPendingListings(db),
    db.batch([
      db.prepare(
        `SELECT u.id, u.full_name AS fullName, u.phone, u.role, u.created_at AS createdAt,
                (SELECT count(*) FROM properties p WHERE p.landlord_id = u.id OR p.caretaker_id = u.id) AS listings
         FROM users u
         WHERE u.role IN ('landlord', 'caretaker') AND u.is_verified = 0 AND u.is_active = 1
         ORDER BY u.created_at`,
      ),
      db.prepare(
        `SELECT r.id, r.reason, r.details, r.created_at AS createdAt, p.id AS propertyId, p.slug, p.title,
                p.neighborhood, p.moderation_status AS moderationStatus
         FROM listing_reports r JOIN properties p ON p.id = r.property_id
         WHERE r.status = 'open' ORDER BY r.created_at`,
      ),
      db.prepare(
        `SELECT e.id AS escrowId, e.tour_id AS tourId, p.title AS propertyTitle, tn.full_name AS tenantName,
                ll.full_name AS landlordName, e.amount_kes AS amountKes, e.dispute_reason AS disputeReason,
                e.updated_at AS updatedAt
         FROM escrow_transactions e
         JOIN crib_tours t ON t.id = e.tour_id
         JOIN properties p ON p.id = t.property_id
         JOIN users tn ON tn.id = e.tenant_id
         JOIN users ll ON ll.id = e.landlord_id
         WHERE e.status = 'disputed' ORDER BY e.updated_at`,
      ),
    ]),
  ]);

  return {
    pendingUsers: rows<ModerationQueue["pendingUsers"][number]>(users),
    pendingListings,
    openReports: rows<{
      id: string;
      reason: ReportReason;
      details: string;
      createdAt: string;
      propertyId: string;
      slug: string;
      title: string;
      neighborhood: NeighborhoodSlug;
      moderationStatus: ModerationQueue["openReports"][number]["property"]["moderationStatus"];
    }>(reports).map((r) => ({
      id: r.id,
      reason: r.reason,
      details: r.details,
      createdAt: r.createdAt,
      property: {
        id: r.propertyId,
        slug: r.slug,
        title: r.title,
        neighborhood: r.neighborhood,
        moderationStatus: r.moderationStatus,
      },
    })),
    disputes: rows<ModerationQueue["disputes"][number]>(disputes),
  };
}

/** Landlords see their own fees; admins see the whole platform. */
export async function getFinanceSummary(
  db: D1Database,
  scope: { landlordId: string } | "platform",
): Promise<FinanceSummary> {
  const filter = scope === "platform" ? "1 = 1" : "e.landlord_id = ?";
  const params = scope === "platform" ? [] : [scope.landlordId];
  const [byStatus, earned, transactions] = await db.batch([
    db
      .prepare(
        `SELECT e.status, SUM(e.amount_kes) AS amountKes FROM escrow_transactions e WHERE ${filter} GROUP BY e.status`,
      )
      .bind(...params),
    db
      .prepare(
        `SELECT COALESCE(SUM(e.net_payout_kes), 0) AS net, COALESCE(SUM(e.platform_fee_kes), 0) AS fees
         FROM escrow_transactions e WHERE ${filter} AND e.status = 'released'`,
      )
      .bind(...params),
    db
      .prepare(
        `SELECT e.id, e.tour_id AS tourId, e.amount_kes AS amountKes, e.platform_fee_kes AS platformFeeKes,
                e.net_payout_kes AS netPayoutKes, e.status, e.mpesa_receipt AS mpesaReceipt,
                e.dispute_reason AS disputeReason, e.created_at AS createdAt, e.updated_at AS updatedAt,
                p.title AS propertyTitle, tn.full_name AS tenantName, ll.full_name AS landlordName
         FROM escrow_transactions e
         JOIN crib_tours t ON t.id = e.tour_id
         JOIN properties p ON p.id = t.property_id
         JOIN users tn ON tn.id = e.tenant_id
         JOIN users ll ON ll.id = e.landlord_id
         WHERE ${filter} ORDER BY e.updated_at DESC LIMIT 100`,
      )
      .bind(...params),
  ]);

  const totals = Object.fromEntries(ESCROW_STATUSES.map((s) => [s, 0])) as Record<
    EscrowStatus,
    number
  >;
  for (const r of rows<{ status: EscrowStatus; amountKes: number }>(byStatus))
    totals[r.status] = r.amountKes;
  const sums = rows<{ net: number; fees: number }>(earned)[0] ?? { net: 0, fees: 0 };

  return {
    scope: scope === "platform" ? "platform" : "landlord",
    totals: {
      ...totals,
      netEarnedKes: sums.net,
      platformRevenueKes: scope === "platform" ? sums.fees : 0,
    },
    transactions: rows<FinanceTransaction>(transactions),
  };
}

export async function countLeadsSince(
  db: D1Database,
  landlordScope: { column: string; id: string },
  days: number,
) {
  const row = await db
    .prepare(
      `SELECT count(*) AS n FROM inquiries i JOIN properties p ON p.id = i.property_id
       WHERE p.${landlordScope.column} = ? AND i.created_at >= ?`,
    )
    .bind(landlordScope.id, daysAgo(days))
    .first<{ n: number }>();
  return row?.n ?? 0;
}
