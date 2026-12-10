import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, BadgeCheck, CalendarDays, Check, Droplets, MapPin, MessageCircle, ShieldCheck, Wifi, Zap } from "lucide-react";
import { useState } from "react";

import { getListingBySlug } from "@/lib/marketplace";

export const Route = createFileRoute("/rentals/embu/$neighborhood/$slug")({
  loader: ({ params }) => {
    const listing = getListingBySlug(params.slug);
    if (!listing || listing.neighborhoodSlug !== params.neighborhood) throw notFound();
    return listing;
  },
  head: ({ loaderData }) => {
    const listing = loaderData;
    const title = listing ? `${listing.title} · KES ${listing.rent.toLocaleString()} | CribLink Embu` : "Rental home near University of Embu | CribLink Embu";
    const description = listing ? `${listing.type} in ${listing.neighborhood}, ${listing.walkingMinutes} minutes to ${listing.walkingGate}. ${listing.waterSource}, ${listing.wifiReady ? "Wi-Fi ready" : "Wi-Fi not listed"}; rent KES ${listing.rent.toLocaleString()} per month.` : "Explore a local rental near University of Embu.";
    return { meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "article" }, { property: "og:image", content: listing?.image ?? "" }, { name: "twitter:card", content: "summary_large_image" }, { name: "twitter:image", content: listing?.image ?? "" }] };
  },
  component: ListingDetailPage,
});

function ListingDetailPage() {
  const listing = Route.useLoaderData();
  const [tourRequested, setTourRequested] = useState(false);
  const [saved, setSaved] = useState(false);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: listing.title,
    description: listing.description,
    image: [listing.image],
    url: typeof window === "undefined" ? undefined : window.location.href,
    offers: { "@type": "Offer", price: listing.rent, priceCurrency: "KES", availability: listing.status === "vacant" ? "https://schema.org/InStock" : "https://schema.org/SoldOut" },
    address: { "@type": "PostalAddress", addressLocality: listing.neighborhood, addressRegion: "Embu County", addressCountry: "KE" },
    floorSize: { "@type": "QuantitativeValue", unitText: listing.type },
  };

  return <main className="min-h-screen bg-background px-4 py-5 sm:px-8 sm:py-8">
    <div className="mx-auto max-w-6xl">
      <Link to="/" className="inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-primary"><ArrowLeft size={16} /> All Embu homes</Link>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.13em] text-primary">{listing.neighborhood} · {listing.type}</p><h1 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.045em] sm:text-4xl">{listing.title}</h1><p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin size={15} />{listing.walkingMinutes} min walk to {listing.walkingGate} · University of Embu</p></div><span className={`rounded-full px-3 py-1.5 text-xs font-bold ${listing.status === "vacant" ? "bg-emerald-soft text-primary" : "bg-coral-soft text-coral"}`}>{listing.status === "vacant" ? "Available to view" : "Taken / occupied"}</span></div>
      <section className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.65fr)]">
        <div className="overflow-hidden rounded-[24px] border border-border bg-card"><video className="aspect-video w-full bg-foreground object-cover" controls preload="none" poster={listing.image} aria-label={`Sample walkthrough for ${listing.title}`}><source src={listing.videoUrl} type="video/mp4" />Your browser does not support video playback.</video><div className="flex items-start gap-2 border-t border-border px-4 py-3 text-xs leading-5 text-muted-foreground"><span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-sunburst-soft text-foreground">i</span>Sample walkthrough clip for this preview. A live listing should include its own room, water, security and access-road footage.</div></div>
        <div className="flex flex-col rounded-[24px] border border-border bg-card p-5 sm:p-6"><div className="flex items-start justify-between gap-2"><div><p className="text-xs font-semibold text-muted-foreground">Monthly rent</p><p className="mt-1 font-display text-3xl font-extrabold tracking-tight">KES {listing.rent.toLocaleString()}</p></div><button onClick={() => setSaved(!saved)} aria-label={saved ? "Remove from saved homes" : "Save this home"} className={`grid size-10 place-items-center rounded-xl ${saved ? "bg-coral-soft text-coral" : "bg-muted text-muted-foreground hover:text-coral"}`}><span className="text-lg">{saved ? "♥" : "♡"}</span></button></div><p className="mt-1 text-xs text-muted-foreground">No hidden fee details in this sample</p>
          <div className="my-5 grid grid-cols-2 gap-2"><InfoTile icon={<Droplets size={16} />} label={listing.waterSource} /><InfoTile icon={<Wifi size={16} />} label={listing.wifiReady ? "Wi-Fi ready" : "Wi-Fi not listed"} muted={!listing.wifiReady} /><InfoTile icon={<Zap size={16} />} label={listing.tokenMeter ? "Token meter" : "Meter not listed"} muted={!listing.tokenMeter} /><InfoTile icon={<MapPin size={16} />} label={`${listing.walkingMinutes} min · ${listing.walkingGate}`} /></div>
          {listing.verified ? <div className="flex items-center gap-2 rounded-xl bg-emerald-soft p-3 text-xs font-semibold text-primary"><BadgeCheck size={16} /> Verified landlord / caretaker</div> : null}
          <div className="mt-auto space-y-2 pt-5"><button onClick={() => setTourRequested(true)} disabled={listing.status !== "vacant"} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sunburst font-bold text-foreground hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"><CalendarDays size={17} />{tourRequested ? "Tour request sent" : listing.status === "vacant" ? "Request a Crib Tour" : "This home is taken"}</button><button onClick={() => window.alert("Demo only: in-app chat opens from the Explore homes screen.")} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold hover:bg-muted"><MessageCircle size={16} /> Message lister</button></div>
        </div>
      </section>
      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,0.65fr)]"><article className="rounded-[24px] border border-border bg-card p-5 sm:p-6"><h2 className="font-display text-xl font-extrabold">About this home</h2><p className="mt-3 max-w-3xl text-sm leading-7 text-muted-foreground">{listing.description}</p><div className="mt-5 flex flex-wrap gap-2"><span className="rounded-full bg-muted px-3 py-1.5 text-xs font-semibold">{listing.bedrooms} room</span><span className="rounded-full bg-muted px-3 py-1.5 text-xs font-semibold">{listing.bathrooms} bathroom</span><span className="rounded-full bg-muted px-3 py-1.5 text-xs font-semibold">{listing.type}</span></div></article><aside className="rounded-[24px] border border-border bg-card p-5 sm:p-6"><div className="flex items-center gap-2"><ShieldCheck size={18} className="text-primary" /><h2 className="font-display font-bold">Before you travel</h2></div><ul className="mt-3 space-y-2.5 text-xs leading-5 text-muted-foreground"><li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-primary" />Confirm the home is still vacant.</li><li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-primary" />Ask about water and security at the gate.</li><li className="flex gap-2"><Check size={14} className="mt-0.5 shrink-0 text-primary" />Agree on any viewing fee before the tour.</li></ul></aside></div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </div>
  </main>;
}

function InfoTile({ icon, label, muted }: { icon: React.ReactNode; label: string; muted?: boolean }) {
  return <div className={`flex min-h-12 items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${muted ? "bg-muted text-muted-foreground" : "bg-emerald-soft text-primary"}`}>{icon}<span>{label}</span></div>;
}