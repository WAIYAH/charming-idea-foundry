import { queryOptions } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api-client";
import type { LandlordOverview, ModerationQueue, TenantOverview, TourView } from "@/lib/domain";

/*
 * Shared by the dashboard pages and the sidebar counts, so both read one cached request and
 * the counts update whenever a page invalidates its data.
 */
export const tenantOverviewQuery = queryOptions({
  queryKey: ["tenant-overview"],
  queryFn: () => apiFetch<TenantOverview>("/api/tenant/overview"),
});

export const landlordOverviewQuery = queryOptions({
  queryKey: ["landlord-overview"],
  queryFn: () => apiFetch<LandlordOverview>("/api/landlord/overview"),
});

export const moderationQueueQuery = queryOptions({
  queryKey: ["admin-moderation"],
  queryFn: () => apiFetch<ModerationQueue>("/api/admin/moderation"),
});

/** A pending or confirmed tour that has not started yet. */
export function isUpcomingTour(tour: TourView, now = Date.now()): boolean {
  return (
    (tour.status === "pending" || tour.status === "confirmed") && Date.parse(tour.scheduledAt) > now
  );
}
