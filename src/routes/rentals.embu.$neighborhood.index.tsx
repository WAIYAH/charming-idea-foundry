import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, BadgeCheck, MapPin, ShieldCheck } from "lucide-react";

import { getNeighborhoodBySlug, listings } from "@/lib/marketplace";

export const Route = createFileRoute("/rentals/embu/$neighborhood/")({
  loader: ({ params }) => {
    const neighborhood = getNeighborhoodBySlug(params.neighborhood);
    if (!neighborhood) throw notFound();
    return { neighborhood, listings: listings.filter((listing) => listing.neighborhoodSlug === params.neighborhood) };
  },
  head: ({ loaderData }) => {
    const name = loaderData?.neighborhood.name ?? "Embu neighborhood";
    const title = `${name} rentals near University of Embu | CribLink Embu`;
    const description = `Explore sample rentals, local home details and walking estimates for ${name}, Embu County, near University of Embu.`;
    return { meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] };
  },
  component: NeighborhoodPage,
});

function NeighborhoodPage() {
  const { neighborhood, listings: areaListings } = Route.useLoaderData();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: neighborhood.faqs.map((faq) => ({ "@type": "Question", name: faq.question, acceptedAnswer: { "@type": "Answer", text: faq.answer } })),
  };

  return <main className="min-h-screen bg-background px-4 py-6 sm:px-8 sm:py-10">
    <div className="mx-auto max-w-6xl">
      <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary"><ArrowLeft size={16} /> Back to CribLink Embu</Link>
      <section className="mt-6 rounded-[28px] bg-primary px-6 py-8 text-primary-foreground sm:px-10 sm:py-12"><p className="text-xs font-bold uppercase tracking-[0.15em] text-primary-foreground/75">Local rental guide · Embu County</p><h1 className="mt-2 font-display text-4xl font-extrabold tracking-[-0.05em] sm:text-5xl">Homes in {neighborhood.name}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-primary-foreground/80 sm:text-base">{neighborhood.summary}</p><div className="mt-6 flex flex-wrap gap-2"><span className="rounded-full bg-primary-foreground/10 px-3 py-2 text-xs font-semibold">{neighborhood.walkingRange}</span><span className="rounded-full bg-primary-foreground/10 px-3 py-2 text-xs font-semibold">Sample rent from {neighborhood.averageRent}</span></div></section>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,0.75fr)]">
        <section><div className="flex items-end justify-between gap-3"><div><h2 className="font-display text-2xl font-extrabold">Available nearby</h2><p className="mt-1 text-sm text-muted-foreground">Walk times and utilities are displayed per sample listing.</p></div><span className="rounded-full bg-emerald-soft px-3 py-1.5 text-xs font-bold text-primary">{areaListings.length} sample homes</span></div>
          <div className="mt-4 space-y-3">{areaListings.length ? areaListings.map((listing) => <article key={listing.id} className="grid grid-cols-[96px_minmax(0,1fr)] gap-3 rounded-[20px] border border-border bg-card p-3 sm:grid-cols-[140px_minmax(0,1fr)] sm:gap-4 sm:p-4"><img src={listing.image} alt={listing.imageAlt} width="280" height="200" loading="lazy" className="aspect-[1.3/1] size-full rounded-xl object-cover" /><div className="min-w-0"><div className="flex items-center gap-1.5 text-xs font-semibold text-primary">{listing.verified ? <><BadgeCheck size={14} /> Verified lister</> : "New lister"}</div><h3 className="mt-1 truncate font-display text-base font-bold">{listing.title}</h3><p className="mt-1 text-xs text-muted-foreground">{listing.type} · {listing.walkingMinutes} min to {listing.walkingGate}</p><p className="mt-2 font-display text-lg font-extrabold">KES {listing.rent.toLocaleString()}<span className="ml-1 font-body text-[10px] font-medium text-muted-foreground">/ month</span></p><Link to="/rentals/embu/$neighborhood/$slug" params={{ neighborhood: listing.neighborhoodSlug, slug: listing.slug }} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-primary">View home <ArrowRight size={13} /></Link></div></article>) : <div className="rounded-2xl border border-dashed border-border bg-card p-8 text-center text-sm text-muted-foreground">No sample listings for this area yet. Check back as listers add homes.</div>}</div>
        </section>
        <aside className="space-y-4"><div className="rounded-[20px] border border-border bg-card p-5"><div className="flex items-center gap-2"><MapPin size={17} className="text-primary" /><h2 className="font-display font-bold">Know before you go</h2></div><p className="mt-2 text-sm leading-6 text-muted-foreground">Walking times are estimates. Check the home details and confirm availability with the lister before travelling.</p><div className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-soft p-3 text-xs font-semibold text-primary"><ShieldCheck size={15} /> Occupied homes are clearly marked</div></div><div className="rounded-[20px] border border-border bg-card p-5"><h2 className="font-display font-bold">About {neighborhood.name}</h2><div className="mt-3 space-y-4">{neighborhood.faqs.map((faq) => <div key={faq.question}><h3 className="text-sm font-semibold">{faq.question}</h3><p className="mt-1 text-xs leading-5 text-muted-foreground">{faq.answer}</p></div>)}</div></div><Link to="/" className="flex items-center justify-center gap-2 rounded-xl bg-sunburst px-4 py-3 text-sm font-bold">Search all Embu homes <ArrowRight size={16} /></Link></aside>
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </div>
  </main>;
}