import { Link } from "@tanstack/react-router";
import { BadgeCheck, ChevronDown, ExternalLink, LogOut } from "lucide-react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import type { Role, SessionUser } from "@/lib/domain";
import { formatPhone, initials } from "@/lib/format";
import { useLogout } from "@/lib/session";

import type { DashboardNav } from "./use-dashboard-nav";

const ROLE_LABELS: Record<Role, string> = {
  tenant: "House hunter",
  landlord: "Landlord",
  caretaker: "Caretaker",
  admin: "Admin",
};

export function DashboardHeader({ user, nav }: { user: SessionUser; nav: DashboardNav }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b border-border bg-card/95 px-3 backdrop-blur sm:px-5">
      <SidebarTrigger className="size-9" />
      <Separator orientation="vertical" className="mr-1 h-5" />
      <Breadcrumb className="min-w-0">
        <BreadcrumbList className="flex-nowrap">
          {nav.isOverview ? null : (
            <>
              <BreadcrumbItem className="hidden sm:inline-flex">
                <BreadcrumbLink asChild>
                  <Link {...nav.home} activeOptions={{ exact: true }}>
                    {nav.workspace}
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden sm:block" />
            </>
          )}
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="truncate font-semibold">
              {nav.isOverview ? nav.workspace : nav.current}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="ml-auto flex items-center gap-1 sm:gap-2">
        <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
          <Link to="/">
            <ExternalLink aria-hidden /> <span className="sr-only lg:not-sr-only">View site</span>
          </Link>
        </Button>
        <UserMenu user={user} />
      </div>
    </header>
  );
}

function UserMenu({ user }: { user: SessionUser }) {
  const logout = useLogout();
  const showsVerification = user.role === "landlord" || user.role === "caretaker";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-10 gap-2 rounded-full px-1 lg:pr-3">
          <Avatar className="size-8">
            <AvatarFallback className="bg-emerald-soft text-xs font-bold text-primary-strong">
              {initials(user.fullName)}
            </AvatarFallback>
          </Avatar>
          <span className="hidden max-w-40 truncate text-sm font-semibold lg:inline">
            {user.fullName}
          </span>
          <ChevronDown aria-hidden className="hidden text-muted-foreground lg:block" />
          <span className="sr-only">Account menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate font-semibold">{user.fullName}</p>
          <p className="truncate text-xs text-muted-foreground">
            {user.email ?? formatPhone(user.phone)}
          </p>
          <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
            <span className="rounded-full bg-emerald-soft px-2 py-0.5 font-bold text-primary-strong">
              {ROLE_LABELS[user.role]}
            </span>
            {showsVerification && user.isVerified ? (
              <span className="inline-flex items-center gap-1 font-semibold text-primary-strong">
                <BadgeCheck aria-hidden className="size-3.5" /> Verified
              </span>
            ) : null}
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to="/">
            <ExternalLink /> View public site
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void logout()}>
          <LogOut /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
