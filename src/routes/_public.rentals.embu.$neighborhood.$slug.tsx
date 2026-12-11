import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
  BadgeCheck,
  CalendarDays,
  ChevronRight,
  Flag,
  Footprints,
  Heart,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";

import { BookTourDialog } from "@/components/dialogs/book-tour-dialog";
import { InquiryDialog, ReportListingDialog } from "@/components/dialogs/contact-dialogs";
import {
  ListingCard,
  StatusBadge,
  UtilityChips,
  VerifiedBadge,
} from "@/components/listings/listing-card";
import { MediaGallery } from "@/components/listings/media-gallery";
import { Button } from "@/components/ui/button";
import { GATE_LABELS, HOUSE_TYPE_LABELS, WATER_SOURCE_LABELS } from "@/lib/domain";
import { formatDate, formatKes, formatRent } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { neighborhoodName } from "@/lib/neighborhoods";
import { propertyFaqs, propertyJsonLd, propertyPath, SITE_NAME } from "@/lib/seo";
import { useSavedCribs } from "@/lib/use-saved-cribs";
import { cn } from "@/lib/utils";
import { fetchPropertyPage } from "@/server/fns/public";

export const Route = createFileRoute("/_public/rentals/embu/$neighborhood/$slug")({
  loader: async ({ params }) => {
    const page = await fetchPropertyPage({ data: params });
    if (!page) throw notFound();
    return page;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: `Listing not found | ${SITE_NAME}` }] };
    const { property: p, baseUrl } = loaderData;
    const area = neighborhoodName(p.neighborhood);
    return pageHead({
      title: `${p.title} · ${formatRent(p.rentKes)} | ${SITE_NAME}`,
      description: `${HOUSE_TYPE_LABELS[p.houseType]} in ${area}, Embu — ${p.walkingMinsUoem} min walk to ${GATE_LABELS[p.nearestGate]}. ${WATER_SOURCE_LABELS[p.waterSource]}${p.hasWifi ? ", Wi-Fi ready" : ""}. ${p.status === "vacant" ? "Vacant now" : "Currently taken"}; rent ${formatRent(p.rentKes)}.`,
      path: propertyPath(p),
      baseUrl,
      image: p.cover?.url,
      type: "article",
      jsonLd: propertyJsonLd(p, baseUrl),
    });
  },
  component: ListingPage,
});

function ListingPage() {
  const { property: p, similar } = Route.useLoaderData();
  const { savedIds, toggle } = useSavedCribs();
  const [dialog, setDialog] = useState<"tour" | "contact" | "report" | null>(null);
  const area = neighborhoodName(p.neighborhood);
  const saved = savedIds.has(p.id);
  const facts = [
    ["Home type", HOUSE_TYPE_LABELS[p.houseType]],
    ["Monthly rent", formatRent(p.rentKes)],
    ["Deposit", formatKes(p.depositKes)],
    ["Viewing fee", p.viewingFeeKes ? `${formatKes(p.viewingFeeKes)} (held in escrow)` : "Free"],
    ["Walk to campus", `${p.walkingMinsUoem} min to ${GATE_LABELS[p.nearestGate]}`],
    ["Water", WATER_SOURCE_LABELS[p.waterSource]],
    ["Electricity", p.isTokenMeter ? "Own token meter" : "Shared meter"],
    ["Internet", p.hasWifi ? "Wi-Fi ready" : "Not listed"],
    ["Listed", formatDate(p.createdAt)],
  ] as const;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
          <li>
            <Link to="/" className="hover:text-primary-strong hover:underline">
              Embu rentals
            </Link>
          </li>
          <ChevronRight aria-hidden className="size-3.5" />
          <li>
            <Link
              to="/rentals/embu/$neighborhood"
              params={{ neighborhood: p.neighborhood }}
              className="hover:text-primary-strong hover:underline"
            >
              {area}
            </Link>
          </li>
          <ChevronRight aria-hidden className="size-3.5" />
          <li aria-current="page" className="truncate font-medium text-foreground">
            {p.title}
          </li>
        </ol>
      </nav>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">
            {p.title}
          </h1>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Footprints aria-hidden className="size-4" /> {area} · {p.walkingMinsUoem} min walk to{" "}
            {GATE_LABELS[p.nearestGate]}, University of Embu
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={p.status} />
          {p.landlord.isVerified ? <VerifiedBadge /> : null}
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <MediaGallery media={p.media} title={p.title} />

        <aside className="h-fit rounded-2xl border border-border bg-card p-5 lg:sticky lg:top-20">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">Monthly rent</p>
              <p className="font-display text-3xl font-extrabold tracking-tight">
                {formatKes(p.rentKes)}
              </p>
              <p className="text-xs text-muted-foreground">Deposit {formatKes(p.depositKes)}</p>
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => toggle(p.id)}
              aria-pressed={saved}
              aria-label={saved ? "Remove from saved cribs" : "Save this crib"}
            >
              <Heart className={cn(saved && "fill-coral text-coral")} />
            </Button>
          </div>
          <div className="mt-4">
            <UtilityChips property={p} />
          </div>
          <ul className="mt-4 space-y-2 text-sm">
            <li className="flex items-center gap-2">
              <BadgeCheck
                aria-hidden
                className={cn(
                  "size-4",
                  p.landlord.isVerified ? "text-primary" : "text-muted-foreground",
                )}
              />
              Landlord {p.landlord.firstName} ·{" "}
              {p.landlord.isVerified ? "verified" : "not yet verified"}
            </li>
            {p.caretaker ? (
              <li className="flex items-center gap-2">
                <BadgeCheck
                  aria-hidden
                  className={cn(
                    "size-4",
                    p.caretaker.isVerified ? "text-primary" : "text-muted-foreground",
                  )}
                />
                Caretaker {p.caretaker.firstName} ·{" "}
                {p.caretaker.isVerified ? "verified" : "not yet verified"}
              </li>
            ) : null}
          </ul>
          <div className="mt-5 space-y-2">
            <Button
              variant="cta"
              className="h-11 w-full"
              disabled={p.status !== "vacant"}
              onClick={() => setDialog("tour")}
            >
              <CalendarDays /> {p.status === "vacant" ? "Book Crib Tour" : "This home is taken"}
            </Button>
            <Button variant="outline" className="h-11 w-full" onClick={() => setDialog("contact")}>
              <MessageCircle /> Ask the host
            </Button>
          </div>
          <p className="mt-4 flex gap-2 rounded-lg bg-emerald-soft p-3 text-xs text-primary-strong">
            <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
            {p.viewingFeeKes
              ? `The ${formatKes(p.viewingFeeKes)} viewing fee is held by CribLink and only released after your tour.`
              : "Viewing this home is free. Never pay a deposit before you've seen it."}
          </p>
          <button
            type="button"
            onClick={() => setDialog("report")}
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-coral-strong"
          >
            <Flag aria-hidden className="size-3.5" /> Report this listing
          </button>
        </aside>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(300px,1fr)]">
        <section
          aria-labelledby="about-heading"
          className="rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <h2 id="about-heading" className="font-display text-xl font-bold">
            About this home
          </h2>
          {p.description ? (
            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-muted-foreground">
              {p.description}
            </p>
          ) : null}
          <dl className="mt-5 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            {facts.map(([term, value]) => (
              <div key={term} className="flex justify-between gap-3 border-b border-border pb-2">
                <dt className="text-muted-foreground">{term}</dt>
                <dd className="text-right font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section
          aria-labelledby="faq-heading"
          className="rounded-2xl border border-border bg-card p-5 sm:p-6"
        >
          <h2 id="faq-heading" className="font-display text-xl font-bold">
            Questions renters ask
          </h2>
          <dl className="mt-3 space-y-4">
            {propertyFaqs(p).map((faq) => (
              <div key={faq.question}>
                <dt className="text-sm font-semibold">{faq.question}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{faq.answer}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {similar.length ? (
        <section aria-labelledby="similar-heading" className="mt-10">
          <h2 id="similar-heading" className="font-display text-2xl font-extrabold tracking-tight">
            More vacant homes in {area}
          </h2>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {similar.map((property) => (
              <ListingCard
                key={property.id}
                property={property}
                saved={savedIds.has(property.id)}
                onToggleSave={() => toggle(property.id)}
              />
            ))}
          </div>
        </section>
      ) : null}

      <BookTourDialog
        property={p}
        open={dialog === "tour"}
        onOpenChange={(open) => setDialog(open ? "tour" : null)}
      />
      <InquiryDialog
        property={p}
        open={dialog === "contact"}
        onOpenChange={(open) => setDialog(open ? "contact" : null)}
      />
      <ReportListingDialog
        propertyId={p.id}
        open={dialog === "report"}
        onOpenChange={(open) => setDialog(open ? "report" : null)}
      />
    </div>
  );
}
