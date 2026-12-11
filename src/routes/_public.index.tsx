import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Lock,
  MessageSquarePlus,
  Undo2,
} from "lucide-react";
import { useState } from "react";
import { z } from "zod";

import { EmptyState } from "@/components/common";
import { PostRequestDialog } from "@/components/dialogs/contact-dialogs";
import { ListingCard } from "@/components/listings/listing-card";
import { ListingFilters, type HomeSearch } from "@/components/listings/listing-filters";
import { Button } from "@/components/ui/button";
import { GATES, HOUSE_TYPES, NEIGHBORHOOD_SLUGS, PROPERTY_SORTS } from "@/lib/domain";
import { formatRent } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { NEIGHBORHOODS } from "@/lib/neighborhoods";
import { SITE_NAME } from "@/lib/seo";
import { useSavedCribs } from "@/lib/use-saved-cribs";
import { fetchHomePage } from "@/server/fns/public";

// Invalid values in a shared URL fall back to "not set" instead of breaking the page.
const homeSearchSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  neighborhood: z.enum(NEIGHBORHOOD_SLUGS).optional().catch(undefined),
  house_type: z.enum(HOUSE_TYPES).optional().catch(undefined),
  max_rent: z.number().int().min(500).max(300_000).optional().catch(undefined),
  max_walk: z.number().int().min(1).max(120).optional().catch(undefined),
  gate: z.enum(GATES).optional().catch(undefined),
  water: z.enum(["borehole", "county"]).optional().catch(undefined),
  wifi: z.boolean().optional().catch(undefined),
  token_meter: z.boolean().optional().catch(undefined),
  status: z.enum(["vacant", "taken", "all"]).optional().catch(undefined),
  sort: z.enum(PROPERTY_SORTS).optional().catch(undefined),
  page: z.number().int().min(1).max(500).optional().catch(undefined),
});

export const Route = createFileRoute("/_public/")({
  validateSearch: (search): HomeSearch => homeSearchSchema.parse(search),
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => fetchHomePage({ data: deps }),
  head: ({ loaderData }) =>
    pageHead({
      title: `Houses & bedsitters to rent near University of Embu | ${SITE_NAME}`,
      description:
        "Find vacant single rooms, bedsitters and 1–2 bedroom homes in Kangaru, Bagik, Njukiri, Kamiu, Blue Valley and Embu Town. Real video walkthroughs, rent in KES, M-Pesa-protected viewings.",
      // Filtered views all point search engines at the main page.
      path: "/",
      baseUrl: loaderData?.baseUrl,
    }),
  component: HomePage,
});

function HomePage() {
  const { results, stats } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/" });
  const { savedIds, toggle } = useSavedCribs();
  const [requestOpen, setRequestOpen] = useState(false);

  const vacantTotal = stats.reduce((sum, s) => sum + s.vacant, 0);
  const pages = Math.max(1, Math.ceil(results.total / results.pageSize));
  const setSearch = (next: HomeSearch) => void navigate({ search: next, resetScroll: false });

  return (
    <div className="mx-auto max-w-7xl px-4 pb-8 pt-6 sm:px-6">
      <section className="relative isolate overflow-hidden rounded-3xl bg-primary-strong px-6 py-8 text-primary-foreground sm:px-10 sm:py-12">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full border-[40px] border-white/5"
        />
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/85">
          University of Embu · Embu County
        </p>
        <h1 className="mt-2 max-w-2xl font-display text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl">
          Find your crib near UoEm — without wasted trips.
        </h1>
        <p className="mt-3 max-w-xl text-sm text-white/90 sm:text-base">
          Real walkthrough videos, rent in KES, walking time to Main Gate or Kangaru Gate, and
          viewing fees held in M-Pesa escrow until after your tour.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button variant="cta" className="h-11 px-5" onClick={() => setRequestOpen(true)}>
            <MessageSquarePlus /> Post a house request
          </Button>
          <a href="#how-it-works" className="text-sm font-semibold underline underline-offset-4">
            How Crib Tours work
          </a>
        </div>
        <p className="mt-6 text-sm font-semibold text-white/90">
          {vacantTotal} vacant homes across {NEIGHBORHOODS.length} neighbourhoods right now
        </p>
      </section>

      <div className="relative z-10 -mt-4 sm:mx-6">
        <ListingFilters search={search} onChange={setSearch} />
      </div>

      <section aria-labelledby="results-heading" className="mt-8">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 id="results-heading" className="font-display text-2xl font-extrabold tracking-tight">
            {search.neighborhood
              ? `Homes in ${NEIGHBORHOODS.find((n) => n.slug === search.neighborhood)?.name}`
              : "Homes to explore"}
          </h2>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {results.total} {results.total === 1 ? "home" : "homes"} · monthly rent in KES
          </p>
        </div>
        {results.items.length ? (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {results.items.map((property, index) => (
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
              title="No homes match those filters"
              body="Widen the rent or walking range, or post a request so landlords with a match can reach you."
              action={
                <Button variant="cta" onClick={() => setRequestOpen(true)}>
                  Post a house request
                </Button>
              }
            />
          </div>
        )}
        {pages > 1 ? (
          <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-3">
            <Button
              variant="outline"
              disabled={(search.page ?? 1) <= 1}
              onClick={() => setSearch({ ...search, page: (search.page ?? 1) - 1 })}
            >
              <ChevronLeft /> Previous
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {search.page ?? 1} of {pages}
            </span>
            <Button
              variant="outline"
              disabled={(search.page ?? 1) >= pages}
              onClick={() => setSearch({ ...search, page: (search.page ?? 1) + 1 })}
            >
              Next <ChevronRight />
            </Button>
          </nav>
        ) : null}
      </section>

      <section aria-labelledby="areas-heading" className="mt-14">
        <h2 id="areas-heading" className="font-display text-2xl font-extrabold tracking-tight">
          Explore Embu by neighbourhood
        </h2>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {NEIGHBORHOODS.map((n) => {
            const s = stats.find((x) => x.neighborhood === n.slug);
            return (
              <li key={n.slug}>
                <Link
                  to="/rentals/embu/$neighborhood"
                  params={{ neighborhood: n.slug }}
                  className="group block h-full rounded-2xl border border-border bg-card p-5 transition hover:border-primary/40 hover:shadow-sm"
                >
                  <p className="flex items-center justify-between font-display text-lg font-bold">
                    {n.name}
                    <ArrowRight
                      aria-hidden
                      className="size-4 text-primary transition group-hover:translate-x-0.5"
                    />
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{n.summary}</p>
                  <p className="mt-3 text-xs font-semibold">
                    {s?.vacant ?? 0} vacant
                    {s?.avgRentKes ? ` · avg ${formatRent(s.avgRentKes)}` : ""}
                    {s?.minWalkMins != null ? ` · ${s.minWalkMins}–${s.maxWalkMins} min walk` : ""}
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section
        id="how-it-works"
        aria-labelledby="how-heading"
        className="mt-14 rounded-3xl border border-border bg-card p-6 sm:p-8"
      >
        <h2 id="how-heading" className="font-display text-2xl font-extrabold tracking-tight">
          How a Crib Tour works
        </h2>
        <ol className="mt-5 grid gap-5 md:grid-cols-3">
          {[
            {
              icon: CalendarCheck,
              title: "Book a time",
              body: "Choose a physical visit or a live video tour. Many tours are free.",
            },
            {
              icon: Lock,
              title: "Fee held in escrow",
              body: "If there's a viewing fee, you pay by M-Pesa and CribLink holds it — the landlord doesn't get it yet.",
            },
            {
              icon: Undo2,
              title: "Released or refunded",
              body: "After the tour you confirm and the fee is released. Cancelled, no-show or already taken? It's refunded.",
            },
          ].map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="flex gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-soft text-primary-strong">
                <Icon aria-hidden className="size-5" />
              </span>
              <div>
                <p className="font-semibold">
                  {i + 1}. {title}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{body}</p>
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-wrap gap-3 text-sm font-semibold">
          <Link to="/requests" className="text-primary-strong underline underline-offset-4">
            See what house hunters are looking for
          </Link>
          <Link to="/services" className="text-primary-strong underline underline-offset-4">
            Find movers, mama fua and Wi-Fi installers
          </Link>
        </div>
      </section>

      <PostRequestDialog
        open={requestOpen}
        onOpenChange={setRequestOpen}
        defaultNeighborhood={search.neighborhood}
      />
    </div>
  );
}
