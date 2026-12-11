import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { BadgeCheck, CalendarDays, Heart, Lock, MessageSquarePlus, Phone } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import {
  EmptyState,
  ErrorState,
  LoadingCards,
  PageHeading,
  SectionTitle,
  StatTile,
  textLinkClass,
} from "@/components/common";
import { ToursList } from "@/components/dashboard/tours-list";
import { PostRequestDialog } from "@/components/dialogs/contact-dialogs";
import { ListingCard } from "@/components/listings/listing-card";
import { Button } from "@/components/ui/button";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { isUpcomingTour, tenantOverviewQuery } from "@/lib/dashboard-queries";
import { TENANT_SECTIONS, type TenantSection } from "@/lib/dashboard-sections";
import { HOUSE_TYPE_LABELS, type TenantOverview } from "@/lib/domain";
import { firstName, formatDate, formatKes, formatPhone, formatRent } from "@/lib/format";
import { privateHead } from "@/lib/head";
import { neighborhoodName } from "@/lib/neighborhoods";
import { dashboardPath } from "@/lib/session";
import { useSavedCribs } from "@/lib/use-saved-cribs";

export const Route = createFileRoute("/dashboard/tenant")({
  validateSearch: z.object({ tab: z.enum(TENANT_SECTIONS).optional().catch(undefined) }),
  beforeLoad: ({ context }) => {
    if (context.user.role !== "tenant") throw redirect({ to: dashboardPath(context.user.role) });
  },
  head: () => privateHead("My cribs"),
  component: TenantDashboard,
});

const HEADINGS: Record<Exclude<TenantSection, "overview">, { title: string; body: string }> = {
  tours: {
    title: "Crib Tours",
    body: "Every tour you've booked, with what's happening to its viewing fee.",
  },
  saved: { title: "Saved cribs", body: "Homes you've saved to compare later." },
  requests: {
    title: "House requests",
    body: "Tell landlords what you need. Their responses appear here.",
  },
};

function TenantDashboard() {
  const { user } = Route.useRouteContext();
  const { tab: section = "overview" } = Route.useSearch();
  const navigate = useNavigate({ from: "/dashboard/tenant" });
  const queryClient = useQueryClient();
  const { toggle } = useSavedCribs();
  const [requestOpen, setRequestOpen] = useState(false);
  const query = useQuery(tenantOverviewQuery);
  const refresh = () =>
    void queryClient.invalidateQueries({ queryKey: tenantOverviewQuery.queryKey });

  const heading =
    section === "overview"
      ? {
          title: `Hi ${firstName(user.fullName)}`,
          body: "Your saved cribs, Crib Tours and house requests in one place.",
        }
      : HEADINGS[section];

  return (
    <div className="space-y-6">
      <PageHeading
        title={heading.title}
        description={heading.body}
        action={
          section === "overview" || section === "requests" ? (
            <Button variant="cta" onClick={() => setRequestOpen(true)}>
              <MessageSquarePlus /> Post a house request
            </Button>
          ) : undefined
        }
      />

      {query.isPending ? (
        section === "overview" ? (
          <LoadingCards count={4} className="grid-cols-2 xl:grid-cols-4" />
        ) : (
          <LoadingCards count={3} className="lg:grid-cols-1" />
        )
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : section === "overview" ? (
        <Overview data={query.data} onChanged={refresh} onToggleSave={toggle} />
      ) : section === "tours" ? (
        <ToursList
          tours={query.data.tours}
          viewer="tenant"
          simulatePayments={query.data.paymentsSimulated}
          onChanged={refresh}
        />
      ) : section === "saved" ? (
        <SavedCribs saved={query.data.saved} onToggleSave={toggle} />
      ) : (
        <MyRequests requests={query.data.requests} onChanged={refresh} />
      )}

      <PostRequestDialog
        open={requestOpen}
        onOpenChange={setRequestOpen}
        onPosted={() => {
          refresh();
          void navigate({ search: { tab: "requests" } });
        }}
      />
    </div>
  );
}

function Overview({
  data,
  onChanged,
  onToggleSave,
}: {
  data: TenantOverview;
  onChanged: () => void;
  onToggleSave: (propertyId: string) => void;
}) {
  const upcoming = data.tours.filter((tour) => isUpcomingTour(tour));
  const heldKes = data.tours.reduce(
    (sum, tour) => sum + (tour.escrow?.status === "held" ? tour.escrow.amountKes : 0),
    0,
  );
  const responses = data.requests.reduce((sum, request) => sum + request.responses.length, 0);

  return (
    <>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <StatTile label="Saved cribs" value={String(data.saved.length)} icon={Heart} />
        <StatTile label="Upcoming tours" value={String(upcoming.length)} icon={CalendarDays} />
        <StatTile
          label="Fees held in escrow"
          value={formatKes(heldKes)}
          note="Released only after your tour"
          icon={Lock}
        />
        <StatTile
          label="Landlord responses"
          value={String(responses)}
          note="To your house requests"
          icon={MessageSquarePlus}
        />
      </div>

      <section className="space-y-3">
        <SectionTitle
          title="Upcoming tours"
          action={
            data.tours.length ? (
              <Link to="/dashboard/tenant" search={{ tab: "tours" }} className={textLinkClass}>
                All tours
              </Link>
            ) : undefined
          }
        />
        {upcoming.length ? (
          <ToursList
            tours={upcoming.slice(0, 3)}
            viewer="tenant"
            simulatePayments={data.paymentsSimulated}
            onChanged={onChanged}
          />
        ) : (
          <EmptyState
            title="No upcoming tours"
            body="Book a Crib Tour from any listing. Your viewing fee stays in escrow until after the tour."
            action={
              <Button asChild variant="cta">
                <Link to="/">Browse homes</Link>
              </Button>
            }
          />
        )}
      </section>

      <section className="space-y-3">
        <SectionTitle
          title="Saved cribs"
          action={
            data.saved.length > 3 ? (
              <Link to="/dashboard/tenant" search={{ tab: "saved" }} className={textLinkClass}>
                All {data.saved.length} saved
              </Link>
            ) : undefined
          }
        />
        <SavedCribs saved={data.saved.slice(0, 3)} onToggleSave={onToggleSave} />
      </section>
    </>
  );
}

function SavedCribs({
  saved,
  onToggleSave,
}: {
  saved: TenantOverview["saved"];
  onToggleSave: (propertyId: string) => void;
}) {
  if (!saved.length) {
    return (
      <EmptyState
        title="No saved cribs yet"
        body="Tap the heart on any listing to compare it later."
        action={
          <Button asChild variant="cta">
            <Link to="/">Browse homes</Link>
          </Button>
        }
      />
    );
  }
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {saved.map((property) => (
        <ListingCard
          key={property.id}
          property={property}
          saved
          onToggleSave={() => onToggleSave(property.id)}
        />
      ))}
    </div>
  );
}

function MyRequests({
  requests,
  onChanged,
}: {
  requests: TenantOverview["requests"];
  onChanged: () => void;
}) {
  if (!requests.length) {
    return (
      <EmptyState
        title="No requests yet"
        body="Post what you need and landlords with a matching home can respond."
      />
    );
  }

  async function markFound(requestId: string) {
    try {
      await apiFetch(`/api/requests/${requestId}`, {
        method: "PATCH",
        json: { status: "fulfilled" },
      });
      toast.success("Marked as found. Congratulations on your new crib!");
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  return (
    <div className="space-y-4">
      {requests.map((request) => (
        <article key={request.id} className="rounded-2xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-bold">
                {HOUSE_TYPE_LABELS[request.houseType]} in {neighborhoodName(request.neighborhood)} ·
                up to {formatKes(request.maxBudgetKes)}
              </h3>
              <p className="text-xs text-muted-foreground">
                Posted {formatDate(request.createdAt)} ·{" "}
                {request.status === "open" ? "Open" : "Fulfilled"}
              </p>
            </div>
            {request.status === "open" ? (
              <Button size="sm" variant="outline" onClick={() => void markFound(request.id)}>
                I found a place
              </Button>
            ) : null}
          </div>
          {request.requirements ? <p className="mt-2 text-sm">{request.requirements}</p> : null}
          <h4 className="mt-4 text-sm font-semibold">Responses ({request.responses.length})</h4>
          {request.responses.length ? (
            <ul className="mt-2 space-y-2">
              {request.responses.map((response) => (
                <li key={response.id} className="rounded-xl bg-muted/60 p-3 text-sm">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {response.landlord.firstName}
                    {response.landlord.isVerified ? (
                      <BadgeCheck aria-label="Verified landlord" className="size-4 text-primary" />
                    ) : null}
                    <a
                      href={`tel:+${response.landlord.phone}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary-strong hover:underline"
                    >
                      <Phone aria-hidden className="size-3" />{" "}
                      {formatPhone(response.landlord.phone)}
                    </a>
                  </p>
                  <p className="mt-1">{response.message}</p>
                  {response.property ? (
                    <Link
                      to="/rentals/embu/$neighborhood/$slug"
                      params={{
                        neighborhood: response.property.neighborhood,
                        slug: response.property.slug,
                      }}
                      className="mt-1 inline-block text-xs font-semibold text-primary-strong underline underline-offset-4"
                    >
                      {response.property.title} · {formatRent(response.property.rentKes)}
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              No responses yet. Landlords with a match will reach out.
            </p>
          )}
        </article>
      ))}
    </div>
  );
}
