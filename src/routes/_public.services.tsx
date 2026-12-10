import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, MapPin, MessageCircle, Phone, Star } from "lucide-react";
import { z } from "zod";

import { EmptyState, PageHeading } from "@/components/common";
import { Button } from "@/components/ui/button";
import { SERVICE_CATEGORIES, SERVICE_CATEGORY_LABELS } from "@/lib/domain";
import { formatPhone, whatsappUrl } from "@/lib/format";
import { pageHead } from "@/lib/head";
import { neighborhoodName } from "@/lib/neighborhoods";
import { SITE_NAME } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { fetchServicesPage } from "@/server/fns/public";

export const Route = createFileRoute("/_public/services")({
  validateSearch: z.object({ category: z.enum(SERVICE_CATEGORIES).optional().catch(undefined) }),
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => fetchServicesPage({ data: deps }),
  head: ({ loaderData }) =>
    pageHead({
      title: `Movers, mama fua, gas & Wi-Fi in Embu | ${SITE_NAME}`,
      description:
        "Local move-in services around University of Embu: movers and pickups, cleaning and laundry, gas and water refills, and Wi-Fi installers.",
      path: "/services",
      baseUrl: loaderData?.baseUrl,
    }),
  component: ServicesPage,
});

const chip = "rounded-full border px-3 py-1.5 text-xs font-semibold transition";

function ServicesPage() {
  const { services } = Route.useLoaderData();
  const { category } = Route.useSearch();

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <PageHeading
        eyebrow="Settling in"
        title="Move-in services around Embu"
        description="Practical local help for moving day and every day after. Confirm rates directly with each provider."
      />
      <nav aria-label="Service categories" className="mt-6 flex flex-wrap gap-2">
        <Link
          to="/services"
          search={{}}
          className={cn(
            chip,
            !category
              ? "border-primary/40 bg-emerald-soft text-primary-strong"
              : "border-border bg-card hover:bg-muted",
          )}
        >
          All services
        </Link>
        {SERVICE_CATEGORIES.map((c) => (
          <Link
            key={c}
            to="/services"
            search={{ category: c }}
            className={cn(
              chip,
              category === c
                ? "border-primary/40 bg-emerald-soft text-primary-strong"
                : "border-border bg-card hover:bg-muted",
            )}
          >
            {SERVICE_CATEGORY_LABELS[c]}
          </Link>
        ))}
      </nav>

      {services.length ? (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <li
              key={service.id}
              className="flex flex-col rounded-2xl border border-border bg-card p-5"
            >
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary-strong">
                {SERVICE_CATEGORY_LABELS[service.category]}
              </p>
              <h2 className="mt-1 flex items-center gap-1.5 font-display text-lg font-bold">
                {service.businessName}
                {service.isVerified ? (
                  <BadgeCheck aria-label="Verified business" className="size-4 text-primary" />
                ) : null}
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <MapPin aria-hidden className="size-3.5" />{" "}
                  {neighborhoodName(service.neighborhood)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Star aria-hidden className="size-3.5" /> {service.rating.toFixed(1)} rating
                </span>
              </p>
              <p className="mt-3 flex-1 text-sm">{service.description}</p>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button asChild variant="outline" size="sm">
                  <a
                    href={`tel:+${service.phone}`}
                    aria-label={`Call ${service.businessName} on ${formatPhone(service.phone)}`}
                  >
                    <Phone /> Call
                  </a>
                </Button>
                <Button asChild size="sm">
                  <a
                    href={whatsappUrl(
                      service.phone,
                      `Hi ${service.businessName}, I found you on CribLink Embu.`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle /> WhatsApp
                  </a>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-6">
          <EmptyState
            title="No providers in this category yet"
            body="Check back soon as local businesses join."
          />
        </div>
      )}
    </div>
  );
}
