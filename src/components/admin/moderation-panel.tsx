import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { BadgeCheck, Ban } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { EmptyState, ErrorState, LoadingCards } from "@/components/common";
import { PromptDialog } from "@/components/dashboard/prompt-dialog";
import { MediaImage } from "@/components/listings/listing-card";
import { Button } from "@/components/ui/button";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { moderationQueueQuery } from "@/lib/dashboard-queries";
import type { ModerationQueueSection } from "@/lib/dashboard-sections";
import { HOUSE_TYPE_LABELS, REPORT_REASON_LABELS } from "@/lib/domain";
import { formatDate, formatKes, formatPhone, formatRent } from "@/lib/format";
import { neighborhoodName } from "@/lib/neighborhoods";

type Decision = { escrowId: string; action: "release" | "refund"; label: string };

/** One admin moderation queue; the sidebar links to each queue with its count. */
export function ModerationPanel({ section }: { section: ModerationQueueSection }) {
  const queryClient = useQueryClient();
  const query = useQuery(moderationQueueQuery);
  const [busy, setBusy] = useState<string | null>(null);
  const [decision, setDecision] = useState<Decision | null>(null);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: moderationQueueQuery.queryKey });
    void queryClient.invalidateQueries({ queryKey: ["admin-reports"] });
    void queryClient.invalidateQueries({ queryKey: ["finance"] });
  };
  async function act(key: string, request: () => Promise<unknown>, success: string) {
    setBusy(key);
    try {
      await request();
      toast.success(success);
      refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(null);
    }
  }
  const moderate = (propertyId: string, status: "approved" | "suspended", success: string) =>
    act(
      propertyId,
      () =>
        apiFetch(`/api/admin/properties/${propertyId}/moderation`, {
          method: "PATCH",
          json: { status },
        }),
      success,
    );

  if (query.isPending) return <LoadingCards count={4} className="lg:grid-cols-2" />;
  if (query.isError)
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;
  const q = query.data;

  if (section === "disputes") {
    return (
      <>
        <Queue
          count={q.disputes.length}
          empty={<EmptyState title="No open disputes" body="Disputed viewing fees appear here." />}
        >
          {q.disputes.map((d) => (
            <Item key={d.escrowId}>
              <p className="font-semibold">{d.propertyTitle}</p>
              <p className="text-xs text-muted-foreground">
                {d.tenantName} → {d.landlordName} · {formatKes(d.amountKes)} ·{" "}
                {formatDate(d.updatedAt)}
              </p>
              {d.disputeReason ? (
                <p className="mt-2 rounded-md bg-sunburst-soft p-2 text-sm">“{d.disputeReason}”</p>
              ) : null}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setDecision({
                      escrowId: d.escrowId,
                      action: "refund",
                      label: "Refund the tenant",
                    })
                  }
                >
                  Refund tenant
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    setDecision({
                      escrowId: d.escrowId,
                      action: "release",
                      label: "Release to the landlord",
                    })
                  }
                >
                  Release to landlord
                </Button>
              </div>
            </Item>
          ))}
        </Queue>
        <PromptDialog
          open={decision !== null}
          onOpenChange={(o) => !o && setDecision(null)}
          title={decision?.label ?? ""}
          description="This is final and is recorded in the escrow ledger with your name."
          label="Note for the ledger"
          minLength={3}
          confirmLabel={decision?.action === "refund" ? "Refund" : "Release"}
          onSubmit={async (note) => {
            if (!decision) return;
            await apiFetch(`/api/admin/escrow/${decision.escrowId}`, {
              method: "PATCH",
              json: { action: decision.action, note },
            });
            toast.success(decision.action === "refund" ? "Refund recorded." : "Release recorded.");
            refresh();
          }}
        />
      </>
    );
  }

  if (section === "verify") {
    return (
      <Queue
        count={q.pendingUsers.length}
        empty={
          <EmptyState
            title="Everyone is verified"
            body="New landlords and caretakers appear here after an ID or ownership check is due."
          />
        }
      >
        {q.pendingUsers.map((u) => (
          <Item key={u.id}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold">
                  {u.fullName}{" "}
                  <span className="text-xs font-normal capitalize text-muted-foreground">
                    · {u.role}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  <a href={`tel:+${u.phone}`} className="hover:underline">
                    {formatPhone(u.phone)}
                  </a>{" "}
                  · {u.listings} listings · joined {formatDate(u.createdAt)}
                </p>
              </div>
              <Button
                size="sm"
                disabled={busy === u.id}
                onClick={() =>
                  act(
                    u.id,
                    () =>
                      apiFetch(`/api/admin/verify/${u.id}`, {
                        method: "PATCH",
                        json: { isVerified: true },
                      }),
                    `${u.fullName} verified.`,
                  )
                }
              >
                <BadgeCheck /> Verify
              </Button>
            </div>
          </Item>
        ))}
      </Queue>
    );
  }

  if (section === "review") {
    return (
      <Queue
        count={q.pendingListings.length}
        empty={
          <EmptyState
            title="Nothing to review"
            body="Listings from unverified landlords wait here before going live."
          />
        }
      >
        {q.pendingListings.map((p) => (
          <Item key={p.id}>
            <div className="grid grid-cols-[5.5rem_1fr] gap-3">
              <MediaImage media={p.cover} fallbackAlt={p.title} className="rounded-lg" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{p.title}</p>
                <p className="text-xs text-muted-foreground">
                  {p.landlordName} · {neighborhoodName(p.neighborhood)} ·{" "}
                  {HOUSE_TYPE_LABELS[p.houseType]} · {formatRent(p.rentKes)}
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={busy === p.id}
                    onClick={() => moderate(p.id, "approved", "Listing approved and live.")}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy === p.id}
                    onClick={() => moderate(p.id, "suspended", "Listing suspended.")}
                  >
                    <Ban /> Suspend
                  </Button>
                </div>
              </div>
            </div>
          </Item>
        ))}
      </Queue>
    );
  }

  return (
    <Queue
      count={q.openReports.length}
      empty={<EmptyState title="No open reports" body="Reports from house hunters appear here." />}
    >
      {q.openReports.map((r) => (
        <Item key={r.id}>
          <p className="font-semibold">
            {r.property.moderationStatus === "approved" ? (
              <Link
                to="/rentals/embu/$neighborhood/$slug"
                params={{ neighborhood: r.property.neighborhood, slug: r.property.slug }}
                className="hover:underline"
              >
                {r.property.title}
              </Link>
            ) : (
              r.property.title
            )}
          </p>
          <p className="text-xs text-muted-foreground">
            {REPORT_REASON_LABELS[r.reason]} · {formatDate(r.createdAt)} · listing is{" "}
            {r.property.moderationStatus}
          </p>
          {r.details ? <p className="mt-2 text-sm">“{r.details}”</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="destructive"
              disabled={busy === r.property.id}
              onClick={() =>
                moderate(r.property.id, "suspended", "Listing suspended; report resolved.")
              }
            >
              <Ban /> Suspend listing
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={busy === r.property.id}
              onClick={() => moderate(r.property.id, "approved", "Report dismissed.")}
            >
              Dismiss report
            </Button>
          </div>
        </Item>
      ))}
    </Queue>
  );
}

function Queue({
  count,
  empty,
  children,
}: {
  count: number;
  empty: ReactNode;
  children: ReactNode;
}) {
  return count ? <div className="grid gap-3 xl:grid-cols-2">{children}</div> : <>{empty}</>;
}

function Item({ children }: { children: React.ReactNode }) {
  return <article className="rounded-2xl border border-border bg-card p-4">{children}</article>;
}
