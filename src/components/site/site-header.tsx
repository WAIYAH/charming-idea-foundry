import { Link } from "@tanstack/react-router";
import { LayoutDashboard, LogIn, Menu, Plus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { dashboardPath, useSessionUser } from "@/lib/session";

export function Logo() {
  return (
    <Link
      to="/"
      className="shrink-0 rounded-md focus-visible:outline-2 focus-visible:outline-ring"
      aria-label="CribLink Embu home"
    >
      <span className="font-display text-xl font-extrabold tracking-[-0.06em]">
        criblink<span className="text-primary">.</span>
      </span>
      <span className="ml-1.5 hidden text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground sm:inline">
        Embu
      </span>
    </Link>
  );
}

const NAV = [
  { to: "/", label: "Explore homes" },
  { to: "/requests", label: "House requests" },
  { to: "/services", label: "Move-in services" },
] as const;

const navLinkClass =
  "rounded-md px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

export function SiteHeader() {
  const user = useSessionUser();
  const [open, setOpen] = useState(false);
  const listTarget = user?.role === "landlord" ? dashboardPath("landlord") : "/register";

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="ml-6 hidden items-center gap-1 md:flex">
          {NAV.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={navLinkClass}
              activeOptions={{ exact: true, includeSearch: false }}
              activeProps={{ className: "bg-emerald-soft text-primary-strong" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link to={dashboardPath(user.role)}>
                <LayoutDashboard /> Dashboard
              </Link>
            </Button>
          ) : (
            <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
              <Link to="/login">
                <LogIn /> Log in
              </Link>
            </Button>
          )}
          <Button asChild variant="cta" size="sm">
            <Link
              to={listTarget}
              {...(listTarget === "/register" ? { search: { role: "landlord" } } : {})}
            >
              <Plus /> List property
            </Link>
          </Button>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="md:hidden" aria-label="Open menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <SheetHeader>
                <SheetTitle>Menu</SheetTitle>
              </SheetHeader>
              <nav
                aria-label="Mobile"
                className="mt-2 flex flex-col gap-1 px-4"
                onClick={() => setOpen(false)}
              >
                {NAV.map((item) => (
                  <Link key={item.to} to={item.to} className={navLinkClass}>
                    {item.label}
                  </Link>
                ))}
                {user ? (
                  <Link to={dashboardPath(user.role)} className={navLinkClass}>
                    Dashboard
                  </Link>
                ) : (
                  <>
                    <Link to="/login" className={navLinkClass}>
                      Log in
                    </Link>
                    <Link to="/register" className={navLinkClass}>
                      Create an account
                    </Link>
                  </>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}
