import { Link, useLocation } from "@tanstack/react-router";
import { CalendarDays, CheckCircle2, Loader2, Lock, XCircle } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { controlClass, Field, NativeSelect } from "@/components/common";
import { SimulatePaymentButtons } from "@/components/simulate-payment";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiRequestError, apiFetch, errorMessage } from "@/lib/api-client";
import {
  TOUR_TYPE_LABELS,
  TOUR_TYPES,
  type PropertySummary,
  type TourType,
  type TourView,
} from "@/lib/domain";
import { formatKes, formatPhone } from "@/lib/format";
import { dashboardPath, useSessionUser } from "@/lib/session";

const TIME_SLOTS = Array.from({ length: 20 }, (_, i) => {
  const minutes = 8 * 60 + i * 30; // 08:00 – 17:30 East Africa Time
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

/** Today's date in Nairobi as YYYY-MM-DD (the date input's min). */
function todayInNairobi(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date());
}

type Phase =
  | { kind: "form" }
  | { kind: "paying"; tourId: string; message: string; simulated: boolean }
  | { kind: "done"; paid: boolean }
  | { kind: "failed" };

const POLL_MS = 3000;
const POLL_LIMIT = 60; // three minutes: Daraja prompts expire after about a minute

/** The phase once M-Pesa has answered, or null while the fee is still pending. */
function settledPhase(tour: TourView): Phase | null {
  if (tour.escrow?.status === "held") return { kind: "done", paid: true };
  if (tour.escrow?.status === "failed") return { kind: "failed" };
  return null;
}

export function BookTourDialog({
  property,
  open,
  onOpenChange,
}: {
  property: Pick<PropertySummary, "id" | "title" | "viewingFeeKes" | "status">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const user = useSessionUser();
  const location = useLocation();
  const [phase, setPhase] = useState<Phase>({ kind: "form" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) {
      setPhase({ kind: "form" });
      setErrors({});
    }
  }, [open]);

  // Wait for the M-Pesa callback to move the escrow out of "pending".
  useEffect(() => {
    if (phase.kind !== "paying") return;
    let tries = 0;
    const timer = window.setInterval(async () => {
      tries++;
      try {
        const next = settledPhase(await apiFetch<TourView>(`/api/tours/${phase.tourId}`));
        if (next) setPhase(next);
      } catch {
        // Keep waiting; a dropped request shouldn't end the flow.
      }
      if (tries >= POLL_LIMIT) window.clearInterval(timer);
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [phase]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const date = String(form.get("date") ?? "");
    const time = String(form.get("time") ?? "");
    if (!date) {
      setErrors({ scheduledAt: "Pick a date." });
      return;
    }
    setSubmitting(true);
    setErrors({});
    try {
      const result = await apiFetch<{
        tour: TourView;
        payment: { required: boolean; simulated: boolean; message: string };
      }>("/api/tours", {
        json: {
          propertyId: property.id,
          tourType: form.get("tourType") as TourType,
          scheduledAt: new Date(`${date}T${time}:00+03:00`).toISOString(),
          ...(property.viewingFeeKes ? { mpesaPhone: String(form.get("mpesaPhone") ?? "") } : {}),
        },
      });
      if (result.payment.required) {
        setPhase({
          kind: "paying",
          tourId: result.tour.id,
          message: result.payment.message,
          simulated: result.payment.simulated,
        });
      } else {
        setPhase({ kind: "done", paid: false });
      }
    } catch (error) {
      if (error instanceof ApiRequestError && error.fields) setErrors(error.fields);
      toast.error(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-xl">
            <CalendarDays aria-hidden className="size-5 text-primary" /> Book a Crib Tour
          </DialogTitle>
          <DialogDescription>{property.title}</DialogDescription>
        </DialogHeader>

        {!user ? (
          <div className="space-y-3 text-sm">
            <p>Log in or create a free house-hunter account to book a tour.</p>
            <div className="flex gap-2">
              <Button asChild>
                <Link to="/login" search={{ redirect: location.href }}>
                  Log in
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link to="/register" search={{ role: "tenant", redirect: location.href }}>
                  Create account
                </Link>
              </Button>
            </div>
          </div>
        ) : user.role !== "tenant" ? (
          <p className="text-sm">
            Tours are booked from a house-hunter account. You're logged in as a {user.role}.
          </p>
        ) : phase.kind === "paying" ? (
          <div className="space-y-3 text-sm">
            <div role="status" aria-live="polite" className="space-y-3">
              <p className="flex items-center gap-2 font-semibold">
                <Loader2 aria-hidden className="size-4 animate-spin text-primary" /> Waiting for
                M-Pesa…
              </p>
              <p className="text-muted-foreground">{phase.message}</p>
            </div>
            {phase.simulated ? (
              <SimulatePaymentButtons
                tourId={phase.tourId}
                amountKes={property.viewingFeeKes}
                onSettled={(tour) => {
                  const next = settledPhase(tour);
                  if (next) setPhase(next);
                }}
              />
            ) : null}
          </div>
        ) : phase.kind === "done" ? (
          <div role="status" aria-live="polite" className="space-y-3 text-sm">
            <p className="flex items-center gap-2 font-semibold text-primary-strong">
              <CheckCircle2 aria-hidden className="size-5" />
              {phase.paid ? "Paid — your fee is held in escrow." : "Tour requested."}
            </p>
            <p className="text-muted-foreground">
              The host will confirm the time.{" "}
              {phase.paid
                ? "The fee is only released after your tour, and refunded if it's cancelled."
                : ""}
            </p>
            <Button asChild variant="outline">
              <Link to={dashboardPath("tenant")} search={{ tab: "tours" }}>
                See my tours
              </Link>
            </Button>
          </div>
        ) : phase.kind === "failed" ? (
          <div role="alert" className="space-y-3 text-sm">
            <p className="flex items-center gap-2 font-semibold">
              <XCircle aria-hidden className="size-5 text-coral-strong" /> The M-Pesa payment didn't
              go through.
            </p>
            <p className="text-muted-foreground">No money was taken. You can try booking again.</p>
            <Button variant="outline" onClick={() => setPhase({ kind: "form" })}>
              Try again
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4" noValidate>
            <fieldset>
              <legend className="text-sm font-semibold">Tour type</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {TOUR_TYPES.map((type, i) => (
                  <label
                    key={type}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-border p-3 text-sm has-[:checked]:border-primary has-[:checked]:bg-emerald-soft"
                  >
                    <input
                      type="radio"
                      name="tourType"
                      value={type}
                      defaultChecked={i === 0}
                      className="accent-[var(--primary-strong)]"
                    />
                    {TOUR_TYPE_LABELS[type]}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date" error={errors["scheduledAt"]}>
                {(a11y) => (
                  <input
                    {...a11y}
                    name="date"
                    type="date"
                    required
                    min={todayInNairobi()}
                    className={controlClass}
                  />
                )}
              </Field>
              <Field label="Time (EAT)">
                {(a11y) => (
                  <NativeSelect {...a11y} name="time" defaultValue="10:00">
                    {TIME_SLOTS.map((slot) => (
                      <option key={slot}>{slot}</option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
            </div>
            {property.viewingFeeKes ? (
              <>
                <Field
                  label="M-Pesa number"
                  error={errors["mpesaPhone"]}
                  hint="You'll get an M-Pesa prompt on this phone."
                >
                  {(a11y) => (
                    <input
                      {...a11y}
                      name="mpesaPhone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      defaultValue={formatPhone(user.phone)}
                      className={controlClass}
                    />
                  )}
                </Field>
                <p className="flex gap-2 rounded-lg bg-emerald-soft p-3 text-xs text-primary-strong">
                  <Lock aria-hidden className="mt-0.5 size-3.5 shrink-0" />
                  <span>
                    <strong>{formatKes(property.viewingFeeKes)} viewing fee</strong>, held by
                    CribLink until after your tour. Refunded if the tour is cancelled or the house
                    is taken first.
                  </span>
                </p>
              </>
            ) : (
              <p className="rounded-lg bg-muted p-3 text-xs">This tour is free.</p>
            )}
            <Button type="submit" variant="cta" className="h-11 w-full" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : <CalendarDays />}
              {property.viewingFeeKes
                ? `Book & pay ${formatKes(property.viewingFeeKes)}`
                : "Request tour"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
