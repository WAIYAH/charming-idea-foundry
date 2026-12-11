import { Smartphone } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { apiFetch, errorMessage } from "@/lib/api-client";
import type { TourView } from "@/lib/domain";
import { formatKes } from "@/lib/format";

/**
 * Stands in for the tenant's phone when M-Pesa is mocked (local development and the client
 * demo). Only render it when the server says payments are simulated; it refuses otherwise.
 */
export function SimulatePaymentButtons({
  tourId,
  amountKes,
  onSettled,
}: {
  tourId: string;
  amountKes: number;
  onSettled: (tour: TourView) => void;
}) {
  const [busy, setBusy] = useState(false);

  async function simulate(outcome: "paid" | "cancelled") {
    setBusy(true);
    try {
      onSettled(
        await apiFetch<TourView>(`/api/tours/${tourId}/simulate-payment`, { json: { outcome } }),
      );
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="w-full space-y-2 rounded-lg border border-dashed border-border bg-muted p-3">
      <p className="flex items-center gap-1.5 text-xs font-semibold">
        <Smartphone aria-hidden className="size-3.5 text-primary" /> Demo: choose what happens on
        the phone
      </p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => simulate("paid")}>
          Simulate payment ({formatKes(amountKes)})
        </Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => simulate("cancelled")}>
          Simulate cancel
        </Button>
      </div>
    </div>
  );
}
