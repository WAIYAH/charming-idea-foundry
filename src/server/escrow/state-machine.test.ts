// @vitest-environment node
import { describe, expect, it } from "vitest";

import { ESCROW_STATUSES } from "@/lib/domain";

import { canTransition, splitViewingFee } from "./state-machine";

describe("escrow state machine", () => {
  it("allows only the documented transitions", () => {
    const allowed = ESCROW_STATUSES.flatMap((from) =>
      ESCROW_STATUSES.filter((to) => canTransition(from, to)).map((to) => `${from}->${to}`),
    );
    expect(allowed.sort()).toEqual(
      [
        "pending->held",
        "pending->failed",
        "held->released",
        "held->disputed",
        "held->refunded",
        "disputed->released",
        "disputed->refunded",
      ].sort(),
    );
  });

  it("never leaves a terminal state", () => {
    for (const terminal of ["released", "refunded", "failed"] as const) {
      expect(ESCROW_STATUSES.some((to) => canTransition(terminal, to))).toBe(false);
    }
  });
});

describe("splitViewingFee", () => {
  it("splits into whole shillings that add up to the amount", () => {
    expect(splitViewingFee(200, 10)).toEqual({ platformFeeKes: 20, netPayoutKes: 180 });
    expect(splitViewingFee(150, 10)).toEqual({ platformFeeKes: 15, netPayoutKes: 135 });
    const odd = splitViewingFee(155, 10);
    expect(odd.platformFeeKes + odd.netPayoutKes).toBe(155);
    expect(Number.isInteger(odd.platformFeeKes)).toBe(true);
  });

  it("rejects non-positive or fractional amounts", () => {
    expect(() => splitViewingFee(0, 10)).toThrow();
    expect(() => splitViewingFee(99.5, 10)).toThrow();
  });
});
