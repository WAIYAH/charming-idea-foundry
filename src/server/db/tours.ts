import type { EscrowStatus, NeighborhoodSlug, TourStatus, TourType, TourView } from "@/lib/domain";

import { newId, nowIso } from "../util";

const TOUR_VIEW_SQL = `
  SELECT t.id, t.tour_type AS tourType, t.scheduled_at AS scheduledAt, t.status, t.meeting_url AS meetingUrl,
         t.completed_at AS completedAt, t.created_at AS createdAt,
         p.id AS propertyId, p.slug AS propertySlug, p.title AS propertyTitle,
         p.neighborhood AS propertyNeighborhood,
         tn.full_name AS tenantName, tn.phone AS tenantPhone,
         COALESCE(ct.full_name, ll.full_name) AS hostName, COALESCE(ct.phone, ll.phone) AS hostPhone,
         e.id AS escrowId, e.amount_kes AS escrowAmountKes, e.platform_fee_kes AS escrowPlatformFeeKes,
         e.net_payout_kes AS escrowNetPayoutKes, e.status AS escrowStatus, e.mpesa_receipt AS escrowReceipt,
         e.dispute_reason AS escrowDisputeReason, e.updated_at AS escrowUpdatedAt
  FROM crib_tours t
  JOIN properties p ON p.id = t.property_id
  JOIN users tn ON tn.id = t.tenant_id
  JOIN users ll ON ll.id = t.landlord_id
  LEFT JOIN users ct ON ct.id = t.caretaker_id
  LEFT JOIN escrow_transactions e ON e.tour_id = t.id`;

type TourViewRow = {
  id: string;
  tourType: TourType;
  scheduledAt: string;
  status: TourStatus;
  meetingUrl: string | null;
  completedAt: string | null;
  createdAt: string;
  propertyId: string;
  propertySlug: string;
  propertyTitle: string;
  propertyNeighborhood: NeighborhoodSlug;
  tenantName: string;
  tenantPhone: string;
  hostName: string;
  hostPhone: string;
  escrowId: string | null;
  escrowAmountKes: number | null;
  escrowPlatformFeeKes: number | null;
  escrowNetPayoutKes: number | null;
  escrowStatus: EscrowStatus | null;
  escrowReceipt: string | null;
  escrowDisputeReason: string | null;
  escrowUpdatedAt: string | null;
};

function toTourView(row: TourViewRow): TourView {
  return {
    id: row.id,
    property: {
      id: row.propertyId,
      slug: row.propertySlug,
      title: row.propertyTitle,
      neighborhood: row.propertyNeighborhood,
    },
    tourType: row.tourType,
    scheduledAt: row.scheduledAt,
    status: row.status,
    meetingUrl: row.meetingUrl,
    completedAt: row.completedAt,
    createdAt: row.createdAt,
    tenant: { fullName: row.tenantName, phone: row.tenantPhone },
    host: { fullName: row.hostName, phone: row.hostPhone },
    escrow:
      row.escrowId && row.escrowStatus
        ? {
            id: row.escrowId,
            amountKes: row.escrowAmountKes ?? 0,
            platformFeeKes: row.escrowPlatformFeeKes ?? 0,
            netPayoutKes: row.escrowNetPayoutKes ?? 0,
            status: row.escrowStatus,
            mpesaReceipt: row.escrowReceipt,
            disputeReason: row.escrowDisputeReason,
            updatedAt: row.escrowUpdatedAt ?? row.createdAt,
          }
        : null,
  };
}

export type TourScope = { column: "tenant_id" | "landlord_id" | "caretaker_id"; id: string };

export async function listTours(
  db: D1Database,
  scope: TourScope,
  limit = 100,
): Promise<TourView[]> {
  const { results } = await db
    .prepare(`${TOUR_VIEW_SQL} WHERE t.${scope.column} = ? ORDER BY t.scheduled_at DESC LIMIT ?`)
    .bind(scope.id, limit)
    .all<TourViewRow>();
  return results.map(toTourView);
}

export async function getTourView(db: D1Database, tourId: string): Promise<TourView | null> {
  const row = await db.prepare(`${TOUR_VIEW_SQL} WHERE t.id = ?`).bind(tourId).first<TourViewRow>();
  return row ? toTourView(row) : null;
}

export type TourAccess = {
  id: string;
  propertyId: string;
  tenantId: string;
  landlordId: string;
  caretakerId: string | null;
  tourType: TourType;
  status: TourStatus;
  scheduledAt: string;
};

const TOUR_ACCESS_SELECT = `
  id, property_id AS propertyId, tenant_id AS tenantId, landlord_id AS landlordId,
  caretaker_id AS caretakerId, tour_type AS tourType, status, scheduled_at AS scheduledAt`;

export async function getTourAccess(db: D1Database, tourId: string): Promise<TourAccess | null> {
  return db
    .prepare(`SELECT ${TOUR_ACCESS_SELECT} FROM crib_tours WHERE id = ?`)
    .bind(tourId)
    .first<TourAccess>();
}

export async function hasActiveTour(
  db: D1Database,
  tenantId: string,
  propertyId: string,
): Promise<boolean> {
  const row = await db
    .prepare(
      `SELECT 1 AS found FROM crib_tours
       WHERE tenant_id = ? AND property_id = ? AND status IN ('pending', 'confirmed') LIMIT 1`,
    )
    .bind(tenantId, propertyId)
    .first();
  return row !== null;
}

export function insertTourStatement(
  db: D1Database,
  tour: Omit<TourAccess, "id" | "status">,
): { tourId: string; statement: D1PreparedStatement } {
  const tourId = newId();
  const now = nowIso();
  return {
    tourId,
    statement: db
      .prepare(
        `INSERT INTO crib_tours (id, property_id, tenant_id, landlord_id, caretaker_id, tour_type, scheduled_at,
                                 status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`,
      )
      .bind(
        tourId,
        tour.propertyId,
        tour.tenantId,
        tour.landlordId,
        tour.caretakerId,
        tour.tourType,
        tour.scheduledAt,
        now,
        now,
      ),
  };
}

/** Guarded status change; returns false if the tour was no longer in `from`. */
export async function setTourStatus(
  db: D1Database,
  tourId: string,
  from: TourStatus[],
  to: TourStatus,
  extra: { meetingUrl?: string | null | undefined; completedAt?: string | undefined } = {},
): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE crib_tours
       SET status = ?, updated_at = ?, meeting_url = COALESCE(?, meeting_url), completed_at = COALESCE(?, completed_at)
       WHERE id = ? AND status IN (SELECT value FROM json_each(?))`,
    )
    .bind(
      to,
      nowIso(),
      extra.meetingUrl ?? null,
      extra.completedAt ?? null,
      tourId,
      JSON.stringify(from),
    )
    .run();
  return result.meta.changes === 1;
}

/** Pending/confirmed tours of a property that haven't happened yet. */
export async function listUpcomingActiveTours(
  db: D1Database,
  propertyId: string,
): Promise<TourAccess[]> {
  const { results } = await db
    .prepare(
      `SELECT ${TOUR_ACCESS_SELECT} FROM crib_tours
       WHERE property_id = ? AND status IN ('pending', 'confirmed') AND scheduled_at > ?`,
    )
    .bind(propertyId, nowIso())
    .all<TourAccess>();
  return results;
}
