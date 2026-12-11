import { useQuery } from "@tanstack/react-query";
import { linkOptions, useLocation, useSearch } from "@tanstack/react-router";
import {
  BadgeCheck,
  CalendarDays,
  Compass,
  Flag,
  Globe,
  Heart,
  Home,
  LayoutDashboard,
  ListChecks,
  Megaphone,
  MessageCircle,
  MessageSquarePlus,
  Scale,
  ScrollText,
  Truck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

import {
  isUpcomingTour,
  landlordOverviewQuery,
  moderationQueueQuery,
  tenantOverviewQuery,
} from "@/lib/dashboard-queries";
import {
  canOpenLandlordSection,
  type AdminSection,
  type LandlordSection,
  type TenantSection,
} from "@/lib/dashboard-sections";
import type { SessionUser } from "@/lib/domain";

const tenantLink = (tab: TenantSection) =>
  linkOptions({ to: "/dashboard/tenant", search: { tab } });
const landlordLink = (tab: LandlordSection) =>
  linkOptions({ to: "/dashboard/landlord", search: { tab } });
const adminLink = (tab: AdminSection) => linkOptions({ to: "/dashboard/admin", search: { tab } });
const PUBLIC_LINKS = {
  home: linkOptions({ to: "/" }),
  requests: linkOptions({ to: "/requests" }),
  services: linkOptions({ to: "/services" }),
};

export type DashboardLink =
  | ReturnType<typeof tenantLink>
  | ReturnType<typeof landlordLink>
  | ReturnType<typeof adminLink>
  | (typeof PUBLIC_LINKS)[keyof typeof PUBLIC_LINKS];

export type NavItem = {
  id: string;
  label: string;
  icon: LucideIcon;
  link: DashboardLink;
  active: boolean;
  /** Shown as a badge when above zero; countLabel completes it for screen readers. */
  count?: number | undefined;
  countLabel?: string | undefined;
};

export type DashboardNav = {
  /** "Landlord dashboard", "My cribs"…: the first breadcrumb and the sidebar subtitle. */
  workspace: string;
  home: DashboardLink;
  /** Label of the open section, and whether it is the overview the workspace links to. */
  current: string;
  isOverview: boolean;
  groups: { label: string; items: NavItem[] }[];
  explore: NavItem[];
};

type Entry<S extends string> = Omit<NavItem, "id" | "link" | "active"> & { id: S };

function items<S extends string>(
  entries: Entry<S>[],
  link: (section: S) => DashboardLink,
  isActive: (section: S) => boolean,
): NavItem[] {
  return entries.map((entry) => ({ ...entry, link: link(entry.id), active: isActive(entry.id) }));
}

function exploreItems(entries: Omit<NavItem, "active">[]): NavItem[] {
  return entries.map((entry) => ({ ...entry, active: false }));
}

/** Sections, live counts and the active item for the signed-in user's dashboard. */
export function useDashboardNav(user: SessionUser): DashboardNav {
  const pathname = useLocation({ select: (location) => location.pathname.replace(/\/$/, "") });
  const { tab } = useSearch({ strict: false });
  const section: string = tab ?? "overview";
  const isHost = user.role === "landlord" || user.role === "caretaker";

  const tenant = useQuery({ ...tenantOverviewQuery, enabled: user.role === "tenant" });
  const host = useQuery({ ...landlordOverviewQuery, enabled: isHost });
  const moderation = useQuery({ ...moderationQueueQuery, enabled: user.role === "admin" });

  const nav = buildNav();
  const active = nav.groups.flatMap((group) => group.items).find((item) => item.active);
  return {
    ...nav,
    current: active?.label ?? "Overview",
    isOverview: !active || active.id === "overview",
  };

  function onSection(path: string, id: string): boolean {
    return pathname === path && section === id;
  }

  function buildNav(): Omit<DashboardNav, "current" | "isOverview"> {
    if (user.role === "tenant") {
      const data = tenant.data;
      return {
        workspace: "My cribs",
        home: tenantLink("overview"),
        groups: [
          {
            label: "My cribs",
            items: items<TenantSection>(
              [
                { id: "overview", label: "Overview", icon: LayoutDashboard },
                {
                  id: "tours",
                  label: "Crib Tours",
                  icon: CalendarDays,
                  count: data?.tours.filter((tour) => isUpcomingTour(tour)).length,
                  countLabel: "upcoming",
                },
                {
                  id: "saved",
                  label: "Saved cribs",
                  icon: Heart,
                  count: data?.saved.length,
                  countLabel: "saved",
                },
                {
                  id: "requests",
                  label: "House requests",
                  icon: MessageSquarePlus,
                  count: data?.requests.filter((request) => request.status === "open").length,
                  countLabel: "open",
                },
              ],
              tenantLink,
              (id) => onSection("/dashboard/tenant", id),
            ),
          },
        ],
        explore: exploreItems([
          { id: "browse", label: "Browse homes", icon: Compass, link: PUBLIC_LINKS.home },
          { id: "board", label: "Requests board", icon: Megaphone, link: PUBLIC_LINKS.requests },
          { id: "services", label: "Move-in services", icon: Truck, link: PUBLIC_LINKS.services },
        ]),
      };
    }

    if (isHost) {
      const isLandlord = user.role === "landlord";
      const kpis = host.data?.kpis;
      const isActive = (id: LandlordSection) => onSection("/dashboard/landlord", id);
      const allowed = (entry: Entry<LandlordSection>) =>
        canOpenLandlordSection(isLandlord, entry.id);
      const manage: Entry<LandlordSection>[] = [
        { id: "overview", label: "Overview", icon: LayoutDashboard },
        { id: "listings", label: isLandlord ? "Listings" : "Assigned homes", icon: Home },
        {
          id: "tours",
          label: "Crib Tours",
          icon: CalendarDays,
          count: kpis?.upcomingTours,
          countLabel: "upcoming",
        },
        {
          id: "leads",
          label: "Leads",
          icon: MessageCircle,
          count: kpis?.leads30d,
          countLabel: "in the last 30 days",
        },
        {
          id: "requests",
          label: "House requests",
          icon: MessageSquarePlus,
          count: host.data?.matchingRequests.length,
          countLabel: "matching",
        },
      ];
      const business: Entry<LandlordSection>[] = [
        { id: "caretakers", label: "Caretakers", icon: Users },
        { id: "money", label: "Money & payouts", icon: Wallet },
      ];
      return {
        workspace: isLandlord ? "Landlord dashboard" : "Caretaker dashboard",
        home: landlordLink("overview"),
        groups: [
          { label: "Manage", items: items(manage.filter(allowed), landlordLink, isActive) },
          { label: "Business", items: items(business.filter(allowed), landlordLink, isActive) },
        ].filter((group) => group.items.length > 0),
        explore: exploreItems([
          { id: "site", label: "Public site", icon: Globe, link: PUBLIC_LINKS.home },
          { id: "board", label: "Requests board", icon: Megaphone, link: PUBLIC_LINKS.requests },
        ]),
      };
    }

    const queue = moderation.data;
    const isActive = (id: AdminSection) => onSection("/dashboard/admin", id);
    return {
      workspace: "Admin console",
      home: adminLink("overview"),
      groups: [
        {
          label: "Insights",
          items: items<AdminSection>(
            [{ id: "overview", label: "Reports", icon: LayoutDashboard }],
            adminLink,
            isActive,
          ),
        },
        {
          label: "Moderation",
          items: items<AdminSection>(
            [
              {
                id: "disputes",
                label: "Fee disputes",
                icon: Scale,
                count: queue?.disputes.length,
                countLabel: "open",
              },
              {
                id: "verify",
                label: "Verify accounts",
                icon: BadgeCheck,
                count: queue?.pendingUsers.length,
                countLabel: "waiting",
              },
              {
                id: "review",
                label: "Listing review",
                icon: ListChecks,
                count: queue?.pendingListings.length,
                countLabel: "waiting",
              },
              {
                id: "reported",
                label: "Reported listings",
                icon: Flag,
                count: queue?.openReports.length,
                countLabel: "open",
              },
            ],
            adminLink,
            isActive,
          ),
        },
        {
          label: "Money",
          items: items<AdminSection>(
            [{ id: "ledger", label: "Escrow ledger", icon: ScrollText }],
            adminLink,
            isActive,
          ),
        },
      ],
      explore: exploreItems([
        { id: "site", label: "Public site", icon: Globe, link: PUBLIC_LINKS.home },
      ]),
    };
  }
}
