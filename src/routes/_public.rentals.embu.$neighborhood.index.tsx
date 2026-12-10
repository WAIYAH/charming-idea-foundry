import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ChevronRight, MessageSquarePlus } from "lucide-react";
import { useState } from "react";

import { EmptyState } from "@/components/common";
import { PostRequestDialog } from "@/components/dialogs/contact-dialogs";
import { ListingCard } from "@/components/listings/listing-card";
import { Button } from "@/components/ui/button";
import { formatRent } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { getNeighborhood, NEIGHBORHOODS } from "@/lib/neighborhoods";
import { neighborhoodFaqs, neighborhoodJsonLd, neighborhoodPath, SITE_NAME } from "@/lib/seo";
import { useSavedCribs } from "@/lib/use-saved-cribs";
import { fetchNeighborhoodPage } from "@/server/fns/public";

export const Route = createFileRoute("/_public/rentals/embu/$neighborhood/")({
  loader: async ({ params }) => {
    const neighborhood = getNeighborhood(params.neighborhood);
    const page = neighborhood ? await fetchNeighborhoodPage({ data: params.neighborhood }) : null;
    if (!neighborhood || !page) throw notFound();
    return { ...page, neighborhood, faqs: neighborhoodFaqs(neighborhood, page.stats) };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: `Area not found | ${SITE_NAME}` }] };
    const { neighborhood: n, stats, listings, faqs, baseUrl } = loaderData;
    const rent = stats?.avgRentKes ? ` Average rent ${formatRent(stats.avgRentKes)}.` : "";
    return pageHead({
      title: `Houses for rent in ${n.name}, Embu — near University of Embu | ${SITE_NAME}`,
      description: `${stats?.vacant ?? 0} vacant single rooms, bedsitters and apartments in ${n.name}, a short walk from UoEm.${rent} Video walkthroughs and M-Pesa-protected viewings.`,
      path: neighborhoodPath(n.slug),
      baseUrl,
      jsonLd: neighborhoodJsonLd(n, listings, faqs, baseUrl),
    });
  },
  component: NeighborhoodPage,
});

function NeighborhoodPage() {
  const { neighborhood: n, listings, stats, faqs } = Route.useLoaderData();
  const { savedIds, toggle } = useSavedCribs();
  const [requestOpen, setRequestOpen] = useState(false);
  // Vacant homes first; taken ones stay visible so renters can skip a wasted trip.
  const ordered = [...listings].sort(
    (a, b) => Number(a.status === "taken") - Number(b.status === "taken"),
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <nav aria-label="Breadcrumb">
        <ol className="flex items-center gap-1 text-sm text-muted-foreground">
          <li>
            <Link to="/" className="hover:text-primary-strong hover:underline">
              Embu rentals
            </Link>
          </li>
          <ChevronRight aria-hidden className="size-3.5" />
          <li aria-current="page" className="font-medium text-foreground">
            {n.name}
          </li>
        </ol>
      </nav>

      <section className="mt-4 rounded-3xl bg-primary-strong px-6 py-8 text-primary-foreground sm:px-10 sm:py-10">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-white/85">
          Rental guide · Embu County
        </p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
          Houses for rent in {n.name}
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-white/90 sm:text-base">{n.summary}</p>
        <ul className="mt-5 flex flex-wrap gap-2 text-xs font-semibold">
          <li className="rounded-full bg-white/15 px-3 py-1.5">{stats?.vacant ?? 0} vacant now</li>
          {stats?.avgRentKes ? (
            <li className="rounded-full bg-white/15 px-3 py-1.5">
              Avg {formatRent(stats.avgRentKes)}
            </li>
          ) : null}
          {stats?.minWalkMins != null ? (
            <li className="rounded-full bg-white/15 px-3 py-1.5">
              {stats.minWalkMins}–{stats.maxWalkMins} min walk to UoEm
            </li>
          ) : null}
        </ul>
      </section>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]">
        <section aria-labelledby="listings-heading">
          <h2 id="listings-heading" className="font-display text-2xl font-extrabold tracking-tight">
            Homes in {n.name}
          </h2>
          {ordered.length ? (
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              {ordered.map((property, index) => (
                <ListingCard
                  key={property.id}
                  property={property}
                  priority={index === 0}
                  saved={savedIds.has(property.id)}
                  onToggleSave={() => toggle(property.id)}
                />
              ))}
            </div>
          ) : (
            <div className="mt-4">
              <EmptyState
                title={`No listings in ${n.name} yet`}
                body="Post a request and landlords here can contact you."
              />
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-display text-lg font-bold">Can't find the right place?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Tell {n.name} landlords what you need.{" "}
              {stats?.openRequests ? `${stats.openRequests} house hunters already have.` : ""}
            </p>
            <Button variant="cta" className="mt-3 w-full" onClick={() => setRequestOpen(true)}>
              <MessageSquarePlus /> Post a house request
            </Button>
          </div>
          <section
            aria-labelledby="faq-heading"
            className="rounded-2xl border border-border bg-card p-5"
          >
            <h2 id="faq-heading" className="font-display text-lg font-bold">
              About renting in {n.name}
            </h2>
            <dl className="mt-3 space-y-4">
              {faqs.map((faq) => (
                <div key={faq.question}>
                  <dt className="text-sm font-semibold">{faq.question}</dt>
                  <dd className="mt-1 text-sm text-muted-foreground">{faq.answer}</dd>
                </div>
              ))}
            </dl>
          </section>
          <nav aria-label="Other areas" className="rounded-2xl border border-border bg-card p-5">
            <h2 className="font-display text-lg font-bold">Other areas near UoEm</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {NEIGHBORHOODS.filter((other) => other.slug !== n.slug).map((other) => (
                <li key={other.slug}>
                  <Link
                    to="/rentals/embu/$neighborhood"
                    params={{ neighborhood: other.slug }}
                    className="inline-block rounded-full border border-border px-3 py-1.5 text-xs font-semibold hover:border-primary/40 hover:bg-emerald-soft hover:text-primary-strong"
                  >
                    {other.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      </div>

      <PostRequestDialog
        open={requestOpen}
        onOpenChange={setRequestOpen}
        defaultNeighborhood={n.slug}
      />
    </div>
  );
}
