import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { useDashboardNav } from "@/components/dashboard/use-dashboard-nav";
import { CreditsBar } from "@/components/site/credits-bar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { privateHead } from "@/lib/head";
import { readSidebarOpen } from "@/lib/sidebar-state";

/** Every /dashboard page requires a session; each child route then checks the role. */
export const Route = createFileRoute("/dashboard")({
  beforeLoad: ({ context, location }) => {
    if (!context.user) throw redirect({ to: "/login", search: { redirect: location.href } });
    return { user: context.user, sidebarOpen: readSidebarOpen() };
  },
  head: () => privateHead("Dashboard"),
  component: DashboardLayout,
});

function DashboardLayout() {
  const { user, sidebarOpen } = Route.useRouteContext();
  const nav = useDashboardNav(user);

  return (
    <SidebarProvider defaultOpen={sidebarOpen}>
      <DashboardSidebar user={user} nav={nav} />
      <div className="flex min-w-0 flex-1 flex-col">
        <DashboardHeader user={user} nav={nav} />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
        <footer className="border-t border-border">
          <CreditsBar className="max-w-6xl lg:px-8" />
        </footer>
      </div>
    </SidebarProvider>
  );
}
