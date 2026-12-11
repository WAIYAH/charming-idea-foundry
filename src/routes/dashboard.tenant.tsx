import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { BadgeCheck, CalendarDays, Heart, Lock, MessageSquarePlus, Phone } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { EmptyState, ErrorState, LoadingCards, PageHeading, StatTile } from "@/components/common";
import { ToursList } from "@/components/dashboard/tours-list";
import { PostRequestDialog } from "@/components/dialogs/contact-dialogs";
import { ListingCard } from "@/components/listings/listing-card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { HOUSE_TYPE_LABELS, type TenantOverview } from "@/lib/domain";
import { firstName, formatDate, formatKes, formatPhone, formatRent } from "@/lib/format";
import { privateHead } from "@/lib/head";
import { neighborhoodName } from "@/lib/neighborhoods";
import { dashboardPath } from "@/lib/session";
import { useSavedCribs } from "@/lib/use-saved-cribs";

const TABS = ["tours", "saved", "requests"] as const;

export const Route = createFileRoute("/dashboard/tenant")({
  validateSearch: z.object({ tab: z.enum(TABS).optional().catch(undefined) }),
  beforeLoad: ({ context }) => {
    if (context.user.role !== "tenant") throw redirect({ to: dashboardPath(context.user.role) });
  },
  head: () => privateHead("My cribs"),
  component: TenantDashboard,
});

function TenantDashboard() {
  const { user } = Route.useRouteContext();
  const { tab = "tours" } = Route.useSearch();
  const navigate = useNavigate({ from: "/dashboard/tenant" });
  const queryClient = useQueryClient();
  const { toggle } = useSavedCribs();
  const [requestOpen, setRequestOpen] = useState(false);
  const query = useQuery({
    queryKey: ["tenant-overview"],
    queryFn: () => apiFetch<TenantOverview>("/api/tenant/overview"),
  });
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["tenant-overview"] });

  const data = query.data;
  const upcoming =
    data?.tours.filter(
      (t) =>
        (t.status === "pending" || t.status === "confirmed") &&
        Date.parse(t.scheduledAt) > Date.now(),
    ).length ?? 0;
  const heldKes =
    data?.tours.reduce(
      (sum, t) => sum + (t.escrow?.status === "held" ? t.escrow.amountKes : 0),
      0,
    ) ?? 0;
  const responses = data?.requests.reduce((sum, r) => sum + r.responses.length, 0) ?? 0;

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="House hunter"
        title={`Hi ${firstName(user.fullName)}`}
        description="Your saved cribs, Crib Tours and house requests in one place."
        action={
          <Button variant="cta" onClick={() => setRequestOpen(true)}>
            <MessageSquarePlus /> Post a house request
          </Button>
        }
      />
      {query.isPending ? (
        <LoadingCards count={4} className="lg:grid-cols-4" />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Saved cribs" value={String(query.data.saved.length)} icon={Heart} />
            <StatTile label="Upcoming tours" value={String(upcoming)} icon={CalendarDays} />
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

          <Tabs
            value={tab}
            onValueChange={(value) =>
              void navigate({ search: { tab: value as (typeof TABS)[number] }, replace: true })
            }
          >
            <TabsList>
              <TabsTrigger value="tours">Crib Tours</TabsTrigger>
              <TabsTrigger value="saved">Saved</TabsTrigger>
              <TabsTrigger value="requests">My requests</TabsTrigger>
            </TabsList>
            <TabsContent value="tours" className="mt-4">
              <ToursList tours={query.data.tours} viewer="tenant" onChanged={refresh} />
            </TabsContent>
            <TabsContent value="saved" className="mt-4">
              {query.data.saved.length ? (
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {query.data.saved.map((property) => (
                    <ListingCard
                      key={property.id}
                      property={property}
                      saved
                      onToggleSave={() => toggle(property.id)}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No saved cribs yet"
                  body="Tap the heart on any listing to compare it later."
                  action={
                    <Button asChild variant="cta">
                      <Link to="/">Browse homes</Link>
                    </Button>
                  }
                />
              )}
            </TabsContent>
            <TabsContent value="requests" className="mt-4 space-y-4">
              {query.data.requests.length ? (
                query.data.requests.map((request) => (
                  <article
                    key={request.id}
                    className="rounded-2xl border border-border bg-card p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-lg font-bold">
                          {HOUSE_TYPE_LABELS[request.houseType]} in{" "}
                          {neighborhoodName(request.neighborhood)} · up to{" "}
                          {formatKes(request.maxBudgetKes)}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          Posted {formatDate(request.createdAt)} ·{" "}
                          {request.status === "open" ? "Open" : "Fulfilled"}
                        </p>
                      </div>
                      {request.status === "open" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await apiFetch(`/api/requests/${request.id}`, {
                                method: "PATCH",
                                json: { status: "fulfilled" },
                              });
                              toast.success("Marked as found. Congratulations on your new crib!");
                              refresh();
                            } catch (error) {
                              toast.error(errorMessage(error));
                            }
                          }}
                        >
                          I found a place
                        </Button>
                      ) : null}
                    </div>
                    {request.requirements ? (
                      <p className="mt-2 text-sm">{request.requirements}</p>
                    ) : null}
                    <h4 className="mt-4 text-sm font-semibold">
                      Responses ({request.responses.length})
                    </h4>
                    {request.responses.length ? (
                      <ul className="mt-2 space-y-2">
                        {request.responses.map((response) => (
                          <li key={response.id} className="rounded-xl bg-muted/60 p-3 text-sm">
                            <p className="flex flex-wrap items-center gap-2 font-semibold">
                              {response.landlord.firstName}
                              {response.landlord.isVerified ? (
                                <BadgeCheck
                                  aria-label="Verified landlord"
                                  className="size-4 text-primary"
                                />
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
                ))
              ) : (
                <EmptyState
                  title="No requests yet"
                  body="Post what you need and landlords with a matching home can respond."
                />
              )}
            </TabsContent>
          </Tabs>
        </>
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
