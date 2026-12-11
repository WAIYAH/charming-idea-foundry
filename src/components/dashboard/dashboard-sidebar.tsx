import { Link } from "@tanstack/react-router";
import {
  BadgeCheck,
  Clock3,
  House,
  KeyRound,
  Lock,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import type { SessionUser } from "@/lib/domain";

import type { DashboardNav, NavItem } from "./use-dashboard-nav";

export function DashboardSidebar({ user, nav }: { user: SessionUser; nav: DashboardNav }) {
  const { isMobile, setOpenMobile } = useSidebar();
  const closeOnMobile = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-16 justify-center border-b border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" tooltip={nav.workspace}>
              <Link {...nav.home} activeOptions={{ exact: true }} onClick={closeOnMobile}>
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-strong text-primary-foreground">
                  <House aria-hidden className="size-4" />
                </span>
                <span className="grid min-w-0 leading-tight">
                  <span className="font-display text-lg font-extrabold tracking-[-0.06em]">
                    criblink<span className="text-primary">.</span>
                  </span>
                  <span className="truncate text-xs font-medium text-muted-foreground">
                    {nav.workspace}
                  </span>
                </span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <nav aria-label="Dashboard sections">
          {nav.groups.map((group) => (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <NavMenu items={group.items} onNavigate={closeOnMobile} />
            </SidebarGroup>
          ))}
        </nav>
        <nav aria-label="Explore CribLink" className="mt-auto">
          <SidebarGroup>
            <SidebarGroupLabel>Explore</SidebarGroupLabel>
            <NavMenu items={nav.explore} onNavigate={closeOnMobile} />
          </SidebarGroup>
        </nav>
      </SidebarContent>

      <SidebarFooter className="group-data-[collapsible=icon]:hidden">
        <StatusNote {...statusNote(user)} />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function NavMenu({ items, onNavigate }: { items: NavItem[]; onNavigate: () => void }) {
  return (
    <SidebarMenu>
      {items.map((item) => (
        <SidebarMenuItem key={item.id}>
          <SidebarMenuButton
            asChild
            isActive={item.active}
            tooltip={item.label}
            className="h-9 text-sidebar-foreground/80 data-[active=true]:font-semibold [&>svg]:text-muted-foreground data-[active=true]:[&>svg]:text-sidebar-accent-foreground"
          >
            <Link
              {...item.link}
              activeOptions={{ exact: true }}
              aria-current={item.active ? "page" : undefined}
              onClick={onNavigate}
            >
              <item.icon aria-hidden />
              <span>{item.label}</span>
              {item.count ? (
                <span className="ml-auto rounded-full bg-emerald-soft px-2 py-0.5 text-[11px] font-bold tabular-nums text-primary-strong group-data-[collapsible=icon]:hidden">
                  {item.count}
                  <span className="sr-only"> {item.countLabel}</span>
                </span>
              ) : null}
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

type Note = { icon: LucideIcon; title: string; body: string };

function statusNote(user: SessionUser): Note {
  switch (user.role) {
    case "tenant":
      return {
        icon: Lock,
        title: "Fees held in escrow",
        body: "Viewing fees stay with CribLink until after your tour.",
      };
    case "landlord":
      return user.isVerified
        ? {
            icon: BadgeCheck,
            title: "Verified landlord",
            body: "Your listings go live right away with a trust badge.",
          }
        : {
            icon: Clock3,
            title: "Verification pending",
            body: "New listings wait for an admin review before going live.",
          };
    case "caretaker": {
      const can = [
        user.canHostTours ? "host tours" : null,
        user.canUpdateVacancy ? "mark homes vacant or taken" : null,
      ].filter(Boolean);
      return {
        icon: KeyRound,
        title: "Caretaker access",
        body: can.length
          ? `You can ${can.join(" and ")} for the homes assigned to you.`
          : "You can view the homes assigned to you. Ask your landlord for more access.",
      };
    }
    case "admin":
      return {
        icon: ShieldCheck,
        title: "Escrow safeguard",
        body: "Held fees release 48 hours after a completed tour unless someone disputes.",
      };
  }
}

function StatusNote({ icon: Icon, title, body }: Note) {
  return (
    <div className="rounded-xl border border-sidebar-border bg-background p-3 text-xs">
      <p className="flex items-center gap-1.5 font-semibold text-foreground">
        <Icon aria-hidden className="size-4 shrink-0 text-primary" /> {title}
      </p>
      <p className="mt-1 leading-relaxed text-muted-foreground">{body}</p>
    </div>
  );
}
