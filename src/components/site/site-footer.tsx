import { Link } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";

import { NEIGHBORHOODS } from "@/lib/neighborhoods";

import { Logo } from "./site-header";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border bg-card">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.3fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">
            Verified rentals, real walkthrough videos and M-Pesa-protected Crib Tours for students,
            staff and residents around the University of Embu.
          </p>
          <p className="mt-4 flex items-center gap-2 text-xs font-semibold text-primary-strong">
            <ShieldCheck aria-hidden className="size-4" /> Viewing fees are held in escrow until
            after your tour.
          </p>
        </div>
        <nav aria-label="Rentals by area">
          <h2 className="text-xs font-bold uppercase tracking-[0.13em] text-muted-foreground">
            Rentals by area
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm md:grid-cols-1">
            {NEIGHBORHOODS.map((n) => (
              <li key={n.slug}>
                <Link
                  to="/rentals/embu/$neighborhood"
                  params={{ neighborhood: n.slug }}
                  className="font-medium hover:text-primary-strong hover:underline"
                >
                  Houses in {n.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="CribLink">
          <h2 className="text-xs font-bold uppercase tracking-[0.13em] text-muted-foreground">
            CribLink
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link
                to="/requests"
                className="font-medium hover:text-primary-strong hover:underline"
              >
                House-hunter requests
              </Link>
            </li>
            <li>
              <Link
                to="/services"
                className="font-medium hover:text-primary-strong hover:underline"
              >
                Move-in services
              </Link>
            </li>
            <li>
              <Link
                to="/register"
                search={{ role: "landlord" }}
                className="font-medium hover:text-primary-strong hover:underline"
              >
                List your property
              </Link>
            </li>
            <li>
              <Link to="/login" className="font-medium hover:text-primary-strong hover:underline">
                Log in
              </Link>
            </li>
          </ul>
        </nav>
      </div>
      <p className="border-t border-border px-4 py-4 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} CribLink Embu · Embu County, Kenya
      </p>
    </footer>
  );
}
