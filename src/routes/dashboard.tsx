import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { ExternalLink, LogOut } from "lucide-react";

import { Logo } from "@/components/site/site-header";
import { Button } from "@/components/ui/button";
import { privateHead } from "@/lib/head";
import { useLogout } from "@/lib/session";

const ROLE_LABELS = {
  tenant: "House hunter",
  landlord: "Landlord",
  caretaker: "Caretaker",
  admin: "Admin",
} as const;

/** Every /dashboard page requires a session; each child route then checks the role. */
export const Route = createFileRoute("/dashboard")({
  beforeLoad: ({ context, location }) => {
    if (!context.user) throw redirect({ to: "/login", search: { redirect: location.href } });
    return { user: context.user };
  },
  head: () => privateHead("Dashboard"),
  component: DashboardLayout,
});

function DashboardLayout() {
  const { user } = Route.useRouteContext();
  const logout = useLogout();

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Logo />
          <span className="rounded-full bg-emerald-soft px-2.5 py-1 text-xs font-bold text-primary-strong">
            {ROLE_LABELS[user.role]}
          </span>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <span className="hidden text-sm font-semibold md:inline">{user.fullName}</span>
            <Button asChild variant="ghost" size="sm">
              <Link to="/">
                <ExternalLink /> <span className="hidden sm:inline">View site</span>
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={() => void logout()}>
              <LogOut /> <span className="hidden sm:inline">Log out</span>
            </Button>
          </div>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}
