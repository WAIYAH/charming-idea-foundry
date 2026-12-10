import { Link } from "@tanstack/react-router";
import { BadgeCheck, Droplets, Footprints, Heart, Home, PlayCircle, Wifi, Zap } from "lucide-react";

import {
  GATE_LABELS,
  HOUSE_TYPE_LABELS,
  WATER_SOURCE_LABELS,
  type MediaItem,
  type PropertySummary,
} from "@/lib/domain";
import { formatKes, formatRent } from "@/lib/format";
import { neighborhoodName } from "@/lib/neighborhoods";
import { cn } from "@/lib/utils";

/**
 * Uncropped photo in a box whose aspect ratio comes from the stored width/height, so the
 * page reserves the right space before the image loads (no layout shift).
 */
export function MediaImage({
  media,
  fallbackAlt,
  priority = false,
  className,
}: {
  media: MediaItem | null;
  fallbackAlt: string;
  priority?: boolean;
  className?: string;
}) {
  const ratio = media?.width && media.height ? `${media.width} / ${media.height}` : "3 / 2";
  return (
    <div
      className={cn("relative overflow-hidden bg-muted", className)}
      style={{ aspectRatio: ratio }}
    >
      {media ? (
        <img
          src={media.url}
          alt={media.altText || fallbackAlt}
          width={media.width ?? 1200}
          height={media.height ?? 800}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          {...(priority ? { fetchPriority: "high" as const } : {})}
          className="size-full object-contain"
        />
      ) : (
        <div className="grid size-full place-items-center text-muted-foreground">
          <Home aria-hidden className="size-8" />
          <span className="sr-only">No photo yet</span>
        </div>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: PropertySummary["status"] }) {
  return status === "taken" ? (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-coral-soft px-2.5 py-1 text-xs font-bold text-coral-strong ring-1 ring-coral/40">
      <span aria-hidden className="size-1.5 rounded-full bg-coral" /> Taken
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-soft px-2.5 py-1 text-xs font-bold text-primary-strong">
      <span aria-hidden className="size-1.5 rounded-full bg-primary" /> Vacant
    </span>
  );
}

export function VerifiedBadge({ label = "Verified landlord" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-soft px-2.5 py-1 text-xs font-bold text-primary-strong">
      <BadgeCheck aria-hidden className="size-3.5 text-primary" /> {label}
    </span>
  );
}

export function UtilityChips({ property }: { property: PropertySummary }) {
  const chips = [
    { icon: Droplets, label: WATER_SOURCE_LABELS[property.waterSource], on: true },
    {
      icon: Wifi,
      label: property.hasWifi ? "Wi-Fi ready" : "No Wi-Fi listed",
      on: property.hasWifi,
    },
    {
      icon: Zap,
      label: property.isTokenMeter ? "Token meter" : "Shared meter",
      on: property.isTokenMeter,
    },
  ];
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Utilities">
      {chips.map(({ icon: Icon, label, on }) => (
        <li
          key={label}
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold",
            on ? "bg-emerald-soft text-primary-strong" : "bg-muted text-muted-foreground",
          )}
        >
          <Icon aria-hidden className="size-3" /> {label}
        </li>
      ))}
    </ul>
  );
}

export function ListingCard({
  property,
  priority = false,
  saved,
  onToggleSave,
}: {
  property: PropertySummary;
  priority?: boolean;
  saved?: boolean | undefined;
  onToggleSave?: (() => void) | undefined;
}) {
  const params = { neighborhood: property.neighborhood, slug: property.slug };
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xs transition hover:shadow-md">
      <div className="relative">
        <MediaImage media={property.cover} fallbackAlt={property.title} priority={priority} />
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          <div className="flex flex-wrap gap-1.5">
            {property.status === "taken" ? <StatusBadge status="taken" /> : null}
            {property.hasVideo ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-1 text-xs font-bold shadow-sm">
                <PlayCircle aria-hidden className="size-3.5 text-primary" /> Video tour
              </span>
            ) : null}
          </div>
          {onToggleSave ? (
            <button
              type="button"
              onClick={onToggleSave}
              aria-pressed={Boolean(saved)}
              aria-label={
                saved ? `Remove ${property.title} from saved cribs` : `Save ${property.title}`
              }
              className="relative z-10 grid size-9 place-items-center rounded-full bg-card/95 shadow-sm transition hover:text-coral-strong focus-visible:outline-2 focus-visible:outline-ring"
            >
              <Heart aria-hidden className={cn("size-4", saved && "fill-coral text-coral")} />
            </button>
          ) : null}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-base font-bold leading-snug">
            <Link
              to="/rentals/embu/$neighborhood/$slug"
              params={params}
              className="after:absolute after:inset-0 focus-visible:outline-none"
            >
              {property.title}
            </Link>
          </h3>
          {property.isVerifiedLandlord ? (
            <BadgeCheck
              aria-label="Verified landlord"
              className="mt-0.5 size-5 shrink-0 text-primary"
            />
          ) : null}
        </div>
        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <Footprints aria-hidden className="size-3.5" />
          {neighborhoodName(property.neighborhood)} · {property.walkingMinsUoem} min to{" "}
          {GATE_LABELS[property.nearestGate]}
        </p>
        <div className="mt-3 flex items-end justify-between gap-2">
          <p className="font-display text-xl font-extrabold tracking-tight">
            {formatRent(property.rentKes)}
          </p>
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold">
            {HOUSE_TYPE_LABELS[property.houseType]}
          </span>
        </div>
        <div className="mt-3">
          <UtilityChips property={property} />
        </div>
        <p className="mt-auto pt-3 text-xs text-muted-foreground">
          {property.viewingFeeKes
            ? `${formatKes(property.viewingFeeKes)} viewing fee · held in escrow`
            : "Free Crib Tour"}
        </p>
      </div>
    </article>
  );
}
