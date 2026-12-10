import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router";
import { MapPin, MessageSquarePlus, Wallet } from "lucide-react";
import { useState } from "react";
import { z } from "zod";

import { EmptyState, NativeSelect, PageHeading } from "@/components/common";
import { PostRequestDialog } from "@/components/dialogs/contact-dialogs";
import { Button } from "@/components/ui/button";
import { HOUSE_TYPE_LABELS, NEIGHBORHOOD_SLUGS } from "@/lib/domain";
import { formatDate, formatKes } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { neighborhoodName, NEIGHBORHOODS } from "@/lib/neighborhoods";
import { SITE_NAME } from "@/lib/seo";
import { useSessionUser } from "@/lib/session";
import { fetchRequestsBoard } from "@/server/fns/public";

export const Route = createFileRoute("/_public/requests")({
  validateSearch: z.object({
    neighborhood: z.enum(NEIGHBORHOOD_SLUGS).optional().catch(undefined),
  }),
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => fetchRequestsBoard({ data: deps }),
  head: ({ loaderData }) =>
    pageHead({
      title: `House-hunter requests near University of Embu | ${SITE_NAME}`,
      description:
        "Students and staff post the home they need — area, budget in KES and must-haves. Landlords around UoEm respond with matching listings.",
      path: "/requests",
      baseUrl: loaderData?.baseUrl,
    }),
  component: RequestsPage,
});

function RequestsPage() {
  const { requests } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/requests" });
  const router = useRouter();
  const user = useSessionUser();
  const [open, setOpen] = useState(false);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <PageHeading
        eyebrow="Reverse marketplace"
        title="House-hunter requests"
        description="Post what you're looking for and let landlords around UoEm come to you."
        action={
          <Button variant="cta" onClick={() => setOpen(true)}>
            <MessageSquarePlus /> Post a request
          </Button>
        }
      />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm font-semibold">
          Area
          <NativeSelect
            className="w-48"
            value={search.neighborhood ?? ""}
            onChange={(e) =>
              void navigate({
                search: {
                  neighborhood: (e.currentTarget.value || undefined) as typeof search.neighborhood,
                },
              })
            }
          >
            <option value="">All areas</option>
            {NEIGHBORHOODS.map((n) => (
              <option key={n.slug} value={n.slug}>
                {n.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        {user?.role === "landlord" ? (
          <Link
            to="/dashboard/landlord"
            search={{ tab: "requests" }}
            className="text-sm font-semibold text-primary-strong underline underline-offset-4"
          >
            Respond to requests that match your listings
          </Link>
        ) : null}
      </div>

      {requests.length ? (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {requests.map((request) => (
            <li key={request.id} className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-display text-lg font-bold">
                  {HOUSE_TYPE_LABELS[request.houseType]} wanted in{" "}
                  {neighborhoodName(request.neighborhood)}
                </h2>
                <span className="shrink-0 rounded-full bg-sunburst-soft px-2.5 py-1 text-xs font-bold">
                  {request.responseCount} {request.responseCount === 1 ? "offer" : "offers"}
                </span>
              </div>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <MapPin aria-hidden className="size-3.5" />{" "}
                  {neighborhoodName(request.neighborhood)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Wallet aria-hidden className="size-3.5" /> Up to{" "}
                  {formatKes(request.maxBudgetKes)}/mo
                </span>
                <span>
                  {request.tenantFirstName} · {formatDate(request.createdAt)}
                </span>
              </p>
              {request.requirements ? <p className="mt-3 text-sm">{request.requirements}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-6">
          <EmptyState
            title="No open requests here yet"
            body="Be the first to tell landlords what you need."
          />
        </div>
      )}

      <PostRequestDialog
        open={open}
        onOpenChange={setOpen}
        defaultNeighborhood={search.neighborhood}
        onPosted={() => void router.invalidate()}
      />
    </div>
  );
}
