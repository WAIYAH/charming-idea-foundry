import type { EscrowStatus } from "@/lib/domain";

// Viewing-fee escrow lifecycle. Terminal states have no exits.
//   pending  -> held (M-Pesa confirmed) | failed (cancelled / timed out)
//   held     -> released (tour happened) | disputed (tenant) | refunded (tour cancelled)
//   disputed -> released | refunded (admin decides)
const ALLOWED: Record<EscrowStatus, readonly EscrowStatus[]> = {
  pending: ["held", "failed"],
  held: ["released", "disputed", "refunded"],
  disputed: ["released", "refunded"],
  released: [],
  refunded: [],
  failed: [],
};

export function canTransition(from: EscrowStatus, to: EscrowStatus): boolean {
  return ALLOWED[from].includes(to);
}

/** Held fees are released automatically this long after a tour is marked completed. */
export const AUTO_RELEASE_HOURS = 48;

/** Splits a viewing fee into the platform's share (rounded to whole shillings) and the landlord's. */
export function splitViewingFee(amountKes: number, feePercent: number) {
  if (!Number.isInteger(amountKes) || amountKes <= 0)
    throw new Error("Amount must be a positive whole number");
  const platformFeeKes = Math.round((amountKes * feePercent) / 100);
  return { platformFeeKes, netPayoutKes: amountKes - platformFeeKes };
}
