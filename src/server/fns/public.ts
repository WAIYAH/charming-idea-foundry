// Server functions behind the public, server-rendered pages. They read D1 directly through
// the same repositories as the REST API, so SEO pages need no HTTP round trip to /api.
import { createServerFn } from "@tanstack/react-start";
import { getRequest, getRequestHeader } from "@tanstack/react-start/server";
import { env } from "cloudflare:workers";
import { z } from "zod";

import { NEIGHBORHOOD_SLUGS, SERVICE_CATEGORIES } from "@/lib/domain";
import { getNeighborhood } from "@/lib/neighborhoods";
import { propertyFiltersSchema } from "@/lib/validation";

import { publicBaseUrl } from "../config";
import { getNeighborhoodStats, logSearch } from "../db/analytics";
import { listServices } from "../db/directory";
import { getPublicPropertyBySlug, incrementViews, searchProperties } from "../db/properties";
import { listOpenRequests } from "../db/requests";
import { isBot } from "../util";

const baseUrl = () => publicBaseUrl(env, getRequest().url);

export const fetchHomePage = createServerFn({ method: "GET" })
  .validator((input: z.input<typeof propertyFiltersSchema>) => propertyFiltersSchema.parse(input))
  .handler(async ({ data: filters }) => {
    const [results, stats] = await Promise.all([
      searchProperties(env.DB, filters),
      getNeighborhoodStats(env.DB),
      logSearch(env.DB, filters),
    ]);
    return { results, stats, baseUrl: baseUrl() };
  });

export const fetchPropertyPage = createServerFn({ method: "GET" })
  .validator((input: { neighborhood: string; slug: string }) => input)
  .handler(async ({ data }) => {
    const property = await getPublicPropertyBySlug(env.DB, data.slug);
    if (!property || property.neighborhood !== data.neighborhood) return null;
    const [similar] = await Promise.all([
      searchProperties(
        env.DB,
        propertyFiltersSchema.parse({ neighborhood: property.neighborhood, page_size: 4 }),
      ),
      isBot(getRequestHeader("user-agent")) ? null : incrementViews(env.DB, property.id),
    ]);
    return {
      property,
      similar: similar.items.filter((p) => p.id !== property.id).slice(0, 3),
      baseUrl: baseUrl(),
    };
  });

export const fetchNeighborhoodPage = createServerFn({ method: "GET" })
  .validator((slug: string) => slug)
  .handler(async ({ data: slug }) => {
    if (!getNeighborhood(slug)) return null;
    const [listings, stats] = await Promise.all([
      searchProperties(
        env.DB,
        propertyFiltersSchema.parse({ neighborhood: slug, status: "all", page_size: 48 }),
      ),
      getNeighborhoodStats(env.DB),
    ]);
    return {
      listings: listings.items,
      stats: stats.find((s) => s.neighborhood === slug),
      baseUrl: baseUrl(),
    };
  });

export const fetchRequestsBoard = createServerFn({ method: "GET" })
  .validator((input: { neighborhood?: string | undefined }) =>
    z.object({ neighborhood: z.enum(NEIGHBORHOOD_SLUGS).optional() }).parse(input),
  )
  .handler(async ({ data }) => ({
    requests: await listOpenRequests(env.DB, { neighborhood: data.neighborhood, limit: 60 }),
    baseUrl: baseUrl(),
  }));

export const fetchServicesPage = createServerFn({ method: "GET" })
  .validator((input: { category?: string | undefined }) =>
    z.object({ category: z.enum(SERVICE_CATEGORIES).optional() }).parse(input),
  )
  .handler(async ({ data }) => ({
    services: await listServices(env.DB, { category: data.category }),
    baseUrl: baseUrl(),
  }));
