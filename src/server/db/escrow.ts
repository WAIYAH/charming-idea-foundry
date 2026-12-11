import type { EscrowStatus } from "@/lib/domain";

import { canTransition } from "../escrow/state-machine";
import { conflict } from "../http";
import { newId, nowIso } from "../util";

export type EscrowRow = {
  id: string;
  tourId: string;
  tenantId: string;
  landlordId: string;
  amountKes: number;
  platformFeeKes: number;
  netPayoutKes: number;
  status: EscrowStatus;
  mpesaPhone: string;
  checkoutRequestId: string | null;
  mpesaReceipt: string | null;
};

const ESCROW_SELECT = `
  id, tour_id AS tourId, tenant_id AS tenantId, landlord_id AS landlordId, amount_kes AS amountKes,
  platform_fee_kes AS platformFeeKes, net_payout_kes AS netPayoutKes, status, mpesa_phone AS mpesaPhone,
  checkout_request_id AS checkoutRequestId, mpesa_receipt AS mpesaReceipt`;

export async function findEscrow(
  db: D1Database,
  by: { id: string } | { tourId: string } | { checkoutRequestId: string },
): Promise<EscrowRow | null> {
  const [column, value] =
    "id" in by
      ? ["id", by.id]
      : "tourId" in by
        ? ["tour_id", by.tourId]
        : ["checkout_request_id", by.checkoutRequestId];
  return db
    .prepare(`SELECT ${ESCROW_SELECT} FROM escrow_transactions WHERE ${column} = ?`)
    .bind(value)
    .first<EscrowRow>();
}

/** Statements that open a pending escrow and its first ledger entry (run in the booking batch). */
export function pendingEscrowStatements(
  db: D1Database,
  escrow: Omit<EscrowRow, "id" | "status" | "checkoutRequestId" | "mpesaReceipt">,
): { escrowId: string; statements: D1PreparedStatement[] } {
  const escrowId = newId();
  const now = nowIso();
  return {
    escrowId,
    statements: [
      db
        .prepare(
          `INSERT INTO escrow_transactions (id, tour_id, tenant_id, landlord_id, amount_kes, platform_fee_kes,
                                            net_payout_kes, status, mpesa_phone, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)`,
        )
        .bind(
          escrowId,
          escrow.tourId,
          escrow.tenantId,
          escrow.landlordId,
          escrow.amountKes,
          escrow.platformFeeKes,
          escrow.netPayoutKes,
          escrow.mpesaPhone,
          now,
          now,
        ),
      db
        .prepare(
          `INSERT INTO escrow_events (id, escrow_id, from_status, to_status, actor_user_id, note, created_at)
           VALUES (?, ?, NULL, 'pending', ?, 'Booking created', ?)`,
        )
        .bind(newId(), escrowId, escrow.tenantId, now),
    ],
  };
}

export async function attachCheckout(
  db: D1Database,
  escrowId: string,
  checkoutRequestId: string,
  merchantRequestId: string,
): Promise<void> {
  await db
    .prepare(
      `UPDATE escrow_transactions SET checkout_request_id = ?, merchant_request_id = ?, updated_at = ?
       WHERE id = ? AND status = 'pending'`,
    )
    .bind(checkoutRequestId, merchantRequestId, nowIso(), escrowId)
    .run();
}

export type EscrowTransition = {
  escrow: Pick<EscrowRow, "id" | "status">;
  to: EscrowStatus;
  /** null when the system acts (M-Pesa callback, scheduled release). */
  actorUserId: string | null;
  note: string;
  mpesaReceipt?: string | null;
  resultDesc?: string | null;
  disputeReason?: string | null;
};

/**
 * Moves an escrow to a new status and appends a ledger row, atomically.
 * The UPDATE only applies if the status is still what the caller read, so a duplicate callback
 * or a double click can never apply the same change twice. Throws 409 if the escrow moved on.
 */
export async function transitionEscrow(db: D1Database, t: EscrowTransition): Promise<void> {
  const from = t.escrow.status;
  if (!canTransition(from, t.to)) {
    throw conflict(`A ${from} viewing fee can't become ${t.to}.`);
  }
  const now = nowIso();
  const [update] = await db.batch([
    db
      .prepare(
        `UPDATE escrow_transactions
         SET status = ?, updated_at = ?,
             mpesa_receipt = COALESCE(?, mpesa_receipt),
             result_desc = COALESCE(?, result_desc),
             dispute_reason = COALESCE(?, dispute_reason)
         WHERE id = ? AND status = ?`,
      )
      .bind(
        t.to,
        now,
        t.mpesaReceipt ?? null,
        t.resultDesc ?? null,
        t.disputeReason ?? null,
        t.escrow.id,
        from,
      ),
    // Inserts only if the UPDATE above applied (status and timestamp now match).
    db
      .prepare(
        `INSERT INTO escrow_events (id, escrow_id, from_status, to_status, actor_user_id, note, created_at)
         SELECT ?, id, ?, status, ?, ?, ? FROM escrow_transactions
         WHERE id = ? AND status = ? AND updated_at = ?`,
      )
      .bind(newId(), from, t.actorUserId, t.note, now, t.escrow.id, t.to, now),
  ]);
  if ((update?.meta.changes ?? 0) !== 1) {
    throw conflict("This payment was updated by someone else. Refresh and try again.");
  }
}

/** Held fees whose tour was completed before the cutoff and never disputed. */
export async function listEscrowsDueForRelease(db: D1Database, cutoffIso: string, limit = 100) {
  const { results } = await db
    .prepare(
      `SELECT e.id, e.status FROM escrow_transactions e
       JOIN crib_tours t ON t.id = e.tour_id
       WHERE e.status = 'held' AND t.status = 'completed' AND t.completed_at <= ?
       ORDER BY t.completed_at LIMIT ?`,
    )
    .bind(cutoffIso, limit)
    .all<{ id: string; status: EscrowStatus }>();
  return results;
}
