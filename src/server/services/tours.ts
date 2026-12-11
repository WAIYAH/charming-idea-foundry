import type { SessionUser, TourStatus, TourType, TourView } from "@/lib/domain";
import { formatKes, formatPhone } from "@/lib/format";

import { mpesaMode, platformFeePercent, publicBaseUrl } from "../config";
import {
  attachCheckout,
  findEscrow,
  listEscrowsDueForRelease,
  pendingEscrowStatements,
  transitionEscrow,
} from "../db/escrow";
import { getPropertyAccess } from "../db/properties";
import {
  getTourAccess,
  getTourView,
  hasActiveTour,
  insertTourStatement,
  listUpcomingActiveTours,
  setTourStatus,
} from "../db/tours";
import { AUTO_RELEASE_HOURS, splitViewingFee } from "../escrow/state-machine";
import { ApiError, conflict, forbidden, notFound } from "../http";
import { parseStkCallback, sendStkPush, simulatedStkCallback } from "../mpesa/daraja";
import { nowIso, toBool } from "../util";

const HOUR_MS = 60 * 60 * 1000;
const BOOKING_MIN_LEAD_MS = HOUR_MS;
const BOOKING_MAX_AHEAD_MS = 60 * 24 * HOUR_MS;
/** A host may mark a tour completed from 30 minutes before its start time. */
const COMPLETE_EARLIEST_MS = 30 * 60 * 1000;

async function mustGetTourView(db: D1Database, tourId: string): Promise<TourView> {
  const tour = await getTourView(db, tourId);
  if (!tour) throw notFound("Tour");
  return tour;
}

function assertChanged(changed: boolean): void {
  if (!changed) throw conflict("This tour was updated by someone else. Refresh and try again.");
}

/** The assigned caretaker hosts if they're active and allowed to; otherwise the landlord does. */
async function tourHostCaretaker(
  db: D1Database,
  caretakerId: string | null,
): Promise<string | null> {
  if (!caretakerId) return null;
  const row = await db
    .prepare(`SELECT is_active AS isActive, can_host_tours AS canHost FROM users WHERE id = ?`)
    .bind(caretakerId)
    .first<{ isActive: number; canHost: number }>();
  return row && toBool(row.isActive) && toBool(row.canHost) ? caretakerId : null;
}

function mpesaCallbackUrl(env: Env, requestUrl: string): string {
  return `${publicBaseUrl(env, requestUrl)}/api/mpesa/callback?token=${encodeURIComponent(env.MPESA_CALLBACK_SECRET)}`;
}

/** `simulated`: mock M-Pesa, so the app shows "Simulate payment" instead of waiting for a phone. */
export type BookingPayment = { required: boolean; simulated: boolean; message: string };

export type BookingInput = {
  propertyId: string;
  tourType: TourType;
  scheduledAt: string;
  mpesaPhone?: string | undefined;
};

export async function bookTour(
  env: Env,
  requestUrl: string,
  tenant: SessionUser,
  input: BookingInput,
): Promise<{ tour: TourView; payment: BookingPayment }> {
  const db = env.DB;
  const property = await getPropertyAccess(db, input.propertyId);
  if (!property || property.moderationStatus !== "approved") throw notFound("Listing");
  if (property.status !== "vacant")
    throw conflict("This home has been taken. Try a similar listing.");

  const when = Date.parse(input.scheduledAt);
  if (when < Date.now() + BOOKING_MIN_LEAD_MS) {
    throw new ApiError(400, "VALIDATION_FAILED", "Pick a time at least an hour from now.", {
      scheduledAt: "Pick a time at least an hour from now.",
    });
  }
  if (when > Date.now() + BOOKING_MAX_AHEAD_MS) {
    throw new ApiError(400, "VALIDATION_FAILED", "Tours can be booked up to 60 days ahead.", {
      scheduledAt: "Tours can be booked up to 60 days ahead.",
    });
  }
  if (await hasActiveTour(db, tenant.id, property.id)) {
    throw conflict("You already have a tour booked for this home. Check your dashboard.");
  }

  const { tourId, statement } = insertTourStatement(db, {
    propertyId: property.id,
    tenantId: tenant.id,
    landlordId: property.landlordId,
    caretakerId: await tourHostCaretaker(db, property.caretakerId),
    tourType: input.tourType,
    scheduledAt: new Date(when).toISOString(),
  });

  const fee = property.viewingFeeKes;
  if (fee === 0) {
    await statement.run();
    return {
      tour: await mustGetTourView(db, tourId),
      payment: {
        required: false,
        simulated: false,
        message: "Tour requested. The host will confirm it shortly.",
      },
    };
  }

  const mpesaPhone = input.mpesaPhone ?? tenant.phone;
  const escrow = pendingEscrowStatements(db, {
    tourId,
    tenantId: tenant.id,
    landlordId: property.landlordId,
    amountKes: fee,
    ...splitViewingFee(fee, platformFeePercent(env)),
    mpesaPhone,
  });
  await db.batch([statement, ...escrow.statements]);

  const simulated = mpesaMode(env) === "mock";
  let message: string;
  try {
    const stk = await sendStkPush(env, {
      phone: mpesaPhone,
      amountKes: fee,
      accountReference: "CRIBLINK",
      callbackUrl: mpesaCallbackUrl(env, requestUrl),
    });
    await attachCheckout(db, escrow.escrowId, stk.checkoutRequestId, stk.merchantRequestId);
    message = simulated
      ? stk.customerMessage
      : `Check ${formatPhone(mpesaPhone)} for the M-Pesa prompt of ${formatKes(fee)}. It's held until after your tour.`;
  } catch (error) {
    console.error(error);
    // Roll the booking back so it doesn't block a retry.
    await transitionEscrow(db, {
      escrow: { id: escrow.escrowId, status: "pending" },
      to: "failed",
      actorUserId: null,
      note: "M-Pesa prompt could not be sent",
      resultDesc: "STK Push could not be sent",
    });
    await setTourStatus(db, tourId, ["pending"], "cancelled");
    throw new ApiError(
      502,
      "PAYMENT_START_FAILED",
      "We couldn't reach M-Pesa to start the payment. Please try again in a moment.",
    );
  }

  return {
    tour: await mustGetTourView(db, tourId),
    payment: { required: true, simulated, message },
  };
}

/**
 * Mock M-Pesa only (local development and the client demo): plays the tenant's phone by
 * running the callback Safaricom would send through the normal handler.
 */
export async function simulateTourPayment(
  env: Env,
  tenant: SessionUser,
  tourId: string,
  paid: boolean,
): Promise<TourView> {
  if (mpesaMode(env) !== "mock") throw notFound();
  const { escrow } = await tenantTourWithEscrow(env.DB, tenant, tourId);
  if (escrow.status !== "pending" || !escrow.checkoutRequestId) {
    throw conflict("This payment isn't waiting for M-Pesa any more.");
  }
  await handleStkCallback(
    env.DB,
    simulatedStkCallback({
      checkoutRequestId: escrow.checkoutRequestId,
      amountKes: escrow.amountKes,
      phone: escrow.mpesaPhone,
      paid,
    }),
  );
  return mustGetTourView(env.DB, tourId);
}

export type TourUpdate = {
  status: "confirmed" | "completed" | "cancelled";
  meetingUrl?: string | null | undefined;
  note?: string | undefined;
};

export async function updateTour(
  db: D1Database,
  user: SessionUser,
  tourId: string,
  input: TourUpdate,
): Promise<TourView> {
  const tour = await getTourAccess(db, tourId);
  if (!tour) throw notFound("Tour");
  const isTenant = user.role === "tenant" && user.id === tour.tenantId;
  const isHost =
    (user.role === "landlord" && user.id === tour.landlordId) ||
    (user.role === "caretaker" && user.id === tour.caretakerId);
  // Don't reveal that a tour exists to unrelated accounts.
  if (!isTenant && !isHost) throw notFound("Tour");
  if (isHost && user.role === "caretaker" && !user.canHostTours) {
    throw forbidden("Your landlord hasn't allowed you to host tours.");
  }
  const escrow = await findEscrow(db, { tourId });

  if (input.status === "confirmed") {
    if (!isHost) throw forbidden("Only the host can confirm a tour.");
    if (tour.status !== "pending") throw conflict("Only pending tours can be confirmed.");
    if (escrow && escrow.status !== "held")
      throw conflict("Wait until the viewing fee is paid before confirming.");
    assertChanged(
      await setTourStatus(db, tourId, ["pending"], "confirmed", {
        meetingUrl: tour.tourType === "video" ? input.meetingUrl : undefined,
      }),
    );
  } else if (input.status === "completed") {
    if (!isHost) throw forbidden("Only the host can mark a tour completed.");
    if (tour.status !== "confirmed")
      throw conflict("Confirm the tour before marking it completed.");
    if (Date.parse(tour.scheduledAt) - COMPLETE_EARLIEST_MS > Date.now()) {
      throw conflict("You can mark a tour completed once it has started.");
    }
    assertChanged(
      await setTourStatus(db, tourId, ["confirmed"], "completed", { completedAt: nowIso() }),
    );
  } else {
    const cancellable: TourStatus[] = ["pending", "confirmed"];
    if (!cancellable.includes(tour.status)) throw conflict("This tour can no longer be cancelled.");
    assertChanged(await setTourStatus(db, tourId, cancellable, "cancelled"));
    if (escrow?.status === "held") {
      await transitionEscrow(db, {
        escrow,
        to: "refunded",
        actorUserId: user.id,
        note: `Tour cancelled by ${isTenant ? "tenant" : "host"}${input.note ? `: ${input.note}` : ""}`,
      });
    }
  }
  return mustGetTourView(db, tourId);
}

async function tenantTourWithEscrow(db: D1Database, tenant: SessionUser, tourId: string) {
  const tour = await getTourAccess(db, tourId);
  if (!tour || tour.tenantId !== tenant.id) throw notFound("Tour");
  const escrow = await findEscrow(db, { tourId });
  if (!escrow) throw conflict("This tour had no viewing fee.");
  return { tour, escrow };
}

/** Tenant confirms the tour happened: the held fee goes to the landlord. */
export async function releaseTourFee(
  db: D1Database,
  tenant: SessionUser,
  tourId: string,
): Promise<TourView> {
  const { tour, escrow } = await tenantTourWithEscrow(db, tenant, tourId);
  if (tour.status !== "completed")
    throw conflict("You can release the fee once the host marks the tour completed.");
  await transitionEscrow(db, {
    escrow,
    to: "released",
    actorUserId: tenant.id,
    note: "Tenant confirmed the tour happened",
  });
  return mustGetTourView(db, tourId);
}

/** Tenant disputes a held fee: after the tour, or when the host didn't show up. */
export async function disputeTourFee(
  db: D1Database,
  tenant: SessionUser,
  tourId: string,
  reason: string,
): Promise<TourView> {
  const { tour, escrow } = await tenantTourWithEscrow(db, tenant, tourId);
  const tourTimePassed = Date.parse(tour.scheduledAt) <= Date.now();
  if (!(tour.status === "completed" || (tour.status === "confirmed" && tourTimePassed))) {
    throw conflict("You can raise a dispute once the tour time has passed.");
  }
  await transitionEscrow(db, {
    escrow,
    to: "disputed",
    actorUserId: tenant.id,
    note: reason,
    disputeReason: reason,
  });
  return mustGetTourView(db, tourId);
}

/** When a home is marked Taken, upcoming tours are cancelled and held fees refunded. */
export async function cancelToursForTakenProperty(
  db: D1Database,
  propertyId: string,
  actorId: string,
): Promise<number> {
  const tours = await listUpcomingActiveTours(db, propertyId);
  for (const tour of tours) {
    if (!(await setTourStatus(db, tour.id, ["pending", "confirmed"], "cancelled"))) continue;
    const escrow = await findEscrow(db, { tourId: tour.id });
    if (escrow?.status === "held") {
      await transitionEscrow(db, {
        escrow,
        to: "refunded",
        actorUserId: actorId,
        note: "Home was marked taken before the tour",
      });
    }
  }
  return tours.length;
}

/** Hourly job: releases fees held 48 h after a completed tour that nobody disputed. */
export async function releaseDueEscrows(db: D1Database): Promise<number> {
  const cutoff = new Date(Date.now() - AUTO_RELEASE_HOURS * HOUR_MS).toISOString();
  let released = 0;
  for (const escrow of await listEscrowsDueForRelease(db, cutoff)) {
    try {
      await transitionEscrow(db, {
        escrow,
        to: "released",
        actorUserId: null,
        note: `Released automatically ${AUTO_RELEASE_HOURS} hours after the tour`,
      });
      released++;
    } catch (error) {
      // Someone changed it meanwhile (e.g. a dispute); skip and carry on.
      if (!(error instanceof ApiError && error.status === 409)) throw error;
    }
  }
  return released;
}

export type CallbackOutcome =
  "invalid" | "unknown" | "duplicate" | "amount_mismatch" | "held" | "refunded" | "failed";

/** Applies Safaricom's STK result to the escrow ledger. Safe to call repeatedly. */
export async function handleStkCallback(db: D1Database, body: unknown): Promise<CallbackOutcome> {
  const result = parseStkCallback(body);
  if (!result) return "invalid";
  const escrow = await findEscrow(db, { checkoutRequestId: result.checkoutRequestId });
  if (!escrow) return "unknown";
  if (escrow.status !== "pending") return "duplicate";

  if (result.resultCode !== 0) {
    await transitionEscrow(db, {
      escrow,
      to: "failed",
      actorUserId: null,
      note: result.resultDesc,
      resultDesc: result.resultDesc,
    });
    await setTourStatus(db, escrow.tourId, ["pending"], "cancelled");
    return "failed";
  }

  if (result.amountKes !== escrow.amountKes) {
    // Leave it pending for an admin to investigate rather than trusting a mismatched amount.
    console.error(
      `M-Pesa amount mismatch for escrow ${escrow.id}: expected ${escrow.amountKes}, got ${result.amountKes}`,
    );
    return "amount_mismatch";
  }

  await transitionEscrow(db, {
    escrow,
    to: "held",
    actorUserId: null,
    note: `M-Pesa receipt ${result.receipt ?? "(none)"}`,
    mpesaReceipt: result.receipt,
    resultDesc: result.resultDesc,
  });

  const tour = await getTourAccess(db, escrow.tourId);
  if (tour?.status === "cancelled") {
    await transitionEscrow(db, {
      escrow: { id: escrow.id, status: "held" },
      to: "refunded",
      actorUserId: null,
      note: "Payment arrived after the tour was cancelled",
    });
    return "refunded";
  }
  return "held";
}
