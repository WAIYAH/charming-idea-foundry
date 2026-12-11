import { Link } from "@tanstack/react-router";
import { CalendarDays, Phone, Video } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { EmptyState, EscrowBadge, TourStatusBadge } from "@/components/common";
import { SimulatePaymentButtons } from "@/components/simulate-payment";
import { Button } from "@/components/ui/button";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { isUpcomingTour } from "@/lib/dashboard-queries";
import { TOUR_TYPE_LABELS, type TourView } from "@/lib/domain";
import { formatDateTime, formatKes, formatPhone } from "@/lib/format";
import { neighborhoodName } from "@/lib/neighborhoods";

import { PromptDialog } from "./prompt-dialog";

type Prompt =
  | { kind: "dispute"; tour: TourView }
  | { kind: "confirm-video"; tour: TourView }
  | { kind: "cancel"; tour: TourView };

const COMPLETE_EARLY_MS = 30 * 60 * 1000;

/** Upcoming first (soonest at the top), then past tours (most recent first). */
function sortTours(tours: TourView[]): TourView[] {
  const now = Date.now();
  const time = (t: TourView) => Date.parse(t.scheduledAt);
  const active = (t: TourView) => isUpcomingTour(t, now);
  return [...tours].sort((a, b) =>
    active(a) !== active(b)
      ? active(a)
        ? -1
        : 1
      : active(a)
        ? time(a) - time(b)
        : time(b) - time(a),
  );
}

export function ToursList({
  tours,
  viewer,
  canHost = true,
  simulatePayments = false,
  onChanged,
}: {
  tours: TourView[];
  viewer: "tenant" | "host";
  canHost?: boolean;
  /** Mock M-Pesa: the tenant settles unpaid fees with "Simulate payment". */
  simulatePayments?: boolean;
  onChanged: () => void;
}) {
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function run(tour: TourView, request: () => Promise<unknown>, success: string) {
    setBusyId(tour.id);
    try {
      await request();
      toast.success(success);
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  }
  const patch = (tour: TourView, json: object) =>
    apiFetch(`/api/tours/${tour.id}`, { method: "PATCH", json });

  if (!tours.length) {
    return (
      <EmptyState
        title="No tours yet"
        body={
          viewer === "tenant"
            ? "Book a Crib Tour from any listing."
            : "Tour requests from house hunters will appear here."
        }
        action={
          viewer === "tenant" ? (
            <Button asChild variant="cta">
              <Link to="/">Browse homes</Link>
            </Button>
          ) : undefined
        }
      />
    );
  }

  return (
    <>
      <ul className="space-y-3">
        {sortTours(tours).map((tour) => {
          const start = Date.parse(tour.scheduledAt);
          const busy = busyId === tour.id;
          const held = tour.escrow?.status === "held";
          const unpaid = tour.escrow && tour.escrow.status !== "held";
          const person = viewer === "tenant" ? tour.host : tour.tenant;
          const open = tour.status === "pending" || tour.status === "confirmed";
          return (
            <li key={tour.id} className="rounded-2xl border border-border bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-muted-foreground">
                    {TOUR_TYPE_LABELS[tour.tourType]} ·{" "}
                    {neighborhoodName(tour.property.neighborhood)}
                  </p>
                  <h3 className="mt-0.5 font-display text-base font-bold">
                    <Link
                      to="/rentals/embu/$neighborhood/$slug"
                      params={{
                        neighborhood: tour.property.neighborhood,
                        slug: tour.property.slug,
                      }}
                      className="hover:underline"
                    >
                      {tour.property.title}
                    </Link>
                  </h3>
                  <p className="mt-1 flex items-center gap-1.5 text-sm">
                    <CalendarDays aria-hidden className="size-4 text-primary" />{" "}
                    {formatDateTime(tour.scheduledAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <TourStatusBadge status={tour.status} />
                  {tour.escrow ? <EscrowBadge status={tour.escrow.status} /> : null}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>
                  {viewer === "tenant" ? "Host" : "House hunter"}:{" "}
                  <span className="font-semibold text-foreground">{person.fullName}</span>
                </span>
                <a
                  href={`tel:+${person.phone}`}
                  className="inline-flex items-center gap-1 font-semibold text-primary-strong hover:underline"
                >
                  <Phone aria-hidden className="size-3.5" /> {formatPhone(person.phone)}
                </a>
                {tour.escrow ? (
                  <span>
                    Fee {formatKes(tour.escrow.amountKes)}
                    {viewer === "host"
                      ? ` · you receive ${formatKes(tour.escrow.netPayoutKes)}`
                      : ""}
                  </span>
                ) : (
                  <span>Free tour</span>
                )}
                {tour.meetingUrl && open ? (
                  <a
                    href={tour.meetingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-primary-strong hover:underline"
                  >
                    <Video aria-hidden className="size-3.5" /> Join video tour
                  </a>
                ) : null}
              </div>
              {tour.escrow?.disputeReason ? (
                <p className="mt-2 rounded-md bg-sunburst-soft p-2 text-xs">
                  Dispute: {tour.escrow.disputeReason}
                </p>
              ) : null}
              {viewer === "tenant" &&
              simulatePayments &&
              tour.status === "pending" &&
              tour.escrow?.status === "pending" ? (
                <div className="mt-3">
                  <SimulatePaymentButtons
                    tourId={tour.id}
                    amountKes={tour.escrow.amountKes}
                    onSettled={(settled) => {
                      toast.success(
                        settled.escrow?.status === "held"
                          ? "Paid. The fee is held in escrow until after your tour."
                          : "Payment cancelled, so the tour was cancelled.",
                      );
                      onChanged();
                    }}
                  />
                </div>
              ) : null}

              <div className="mt-3 flex flex-wrap gap-2">
                {viewer === "tenant" ? (
                  <>
                    {tour.status === "completed" && held ? (
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          run(
                            tour,
                            () => apiFetch(`/api/tours/${tour.id}/release`, { method: "POST" }),
                            "Fee released to the landlord. Thanks!",
                          )
                        }
                      >
                        Tour happened — release fee
                      </Button>
                    ) : null}
                    {held &&
                    (tour.status === "completed" ||
                      (tour.status === "confirmed" && start <= Date.now())) ? (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => setPrompt({ kind: "dispute", tour })}
                      >
                        Report a problem
                      </Button>
                    ) : null}
                    {open && start > Date.now() ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => setPrompt({ kind: "cancel", tour })}
                      >
                        Cancel tour
                      </Button>
                    ) : null}
                  </>
                ) : canHost ? (
                  <>
                    {tour.status === "pending" ? (
                      <Button
                        size="sm"
                        disabled={busy || Boolean(unpaid)}
                        title={unpaid ? "Waiting for the viewing fee to be paid" : undefined}
                        onClick={() =>
                          tour.tourType === "video"
                            ? setPrompt({ kind: "confirm-video", tour })
                            : run(
                                tour,
                                () => patch(tour, { status: "confirmed" }),
                                "Tour confirmed.",
                              )
                        }
                      >
                        {unpaid ? "Awaiting payment" : "Confirm tour"}
                      </Button>
                    ) : null}
                    {tour.status === "confirmed" ? (
                      <Button
                        size="sm"
                        disabled={busy || start - COMPLETE_EARLY_MS > Date.now()}
                        onClick={() =>
                          run(
                            tour,
                            () => patch(tour, { status: "completed" }),
                            "Marked as completed.",
                          )
                        }
                      >
                        Mark completed
                      </Button>
                    ) : null}
                    {open ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => setPrompt({ kind: "cancel", tour })}
                      >
                        Cancel
                      </Button>
                    ) : null}
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>

      <PromptDialog
        open={prompt?.kind === "dispute"}
        onOpenChange={(o) => !o && setPrompt(null)}
        title="Report a problem with this tour"
        description="The fee stays held while an admin reviews what happened."
        label="What went wrong?"
        minLength={10}
        confirmLabel="Send dispute"
        onSubmit={async (reason) => {
          if (prompt?.kind !== "dispute") return;
          await apiFetch(`/api/tours/${prompt.tour.id}/dispute`, { json: { reason } });
          toast.success("Dispute sent. The fee stays held until an admin decides.");
          onChanged();
        }}
      />
      <PromptDialog
        open={prompt?.kind === "confirm-video"}
        onOpenChange={(o) => !o && setPrompt(null)}
        title="Confirm live video tour"
        description="Add a video-call link the house hunter can join (optional — you can also call on WhatsApp)."
        label="Meeting link"
        input="url"
        required={false}
        confirmLabel="Confirm tour"
        onSubmit={async (link) => {
          if (prompt?.kind !== "confirm-video") return;
          await patch(prompt.tour, { status: "confirmed", meetingUrl: link || null });
          toast.success("Tour confirmed.");
          onChanged();
        }}
      />
      <PromptDialog
        open={prompt?.kind === "cancel"}
        onOpenChange={(o) => !o && setPrompt(null)}
        title="Cancel this tour?"
        description={
          prompt?.tour.escrow?.status === "held"
            ? "The held viewing fee will be refunded."
            : undefined
        }
        label="Reason (optional)"
        required={false}
        destructive
        confirmLabel="Cancel tour"
        onSubmit={async (note) => {
          if (prompt?.kind !== "cancel") return;
          await patch(prompt.tour, { status: "cancelled", ...(note ? { note } : {}) });
          toast.success("Tour cancelled.");
          onChanged();
        }}
      />
    </>
  );
}
