/**
 * Section ids for each dashboard. They are the `?tab=` values the sidebar links to, so a
 * section can be bookmarked and the browser back button moves between sections.
 */
export const TENANT_SECTIONS = ["overview", "tours", "saved", "requests"] as const;
export const LANDLORD_SECTIONS = [
  "overview",
  "listings",
  "tours",
  "leads",
  "requests",
  "caretakers",
  "money",
] as const;
export const ADMIN_SECTIONS = [
  "overview",
  "disputes",
  "verify",
  "review",
  "reported",
  "ledger",
] as const;

export type TenantSection = (typeof TENANT_SECTIONS)[number];
export type LandlordSection = (typeof LANDLORD_SECTIONS)[number];
export type AdminSection = (typeof ADMIN_SECTIONS)[number];
export type ModerationQueueSection = Extract<
  AdminSection,
  "disputes" | "verify" | "review" | "reported"
>;

/** Caretakers see the landlord dashboard without requests, caretakers or money. */
const CARETAKER_SECTIONS: readonly LandlordSection[] = ["overview", "listings", "tours", "leads"];

export function canOpenLandlordSection(isLandlord: boolean, section: LandlordSection): boolean {
  return isLandlord || CARETAKER_SECTIONS.includes(section);
}
