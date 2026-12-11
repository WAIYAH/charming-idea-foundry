import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders need the Worker runtime and D1,
// and jsdom never loads the stylesheets React waits on.
function matchIds(path: string) {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
  return router.matchRoutes(path).map((match) => match.routeId as string);
}

describe("App routing", () => {
  it("matches the public home page instead of falling back to not found", () => {
    expect(matchIds("/").at(-1)).toBe("/_public/");
  });

  it("renders a listing page on its own, not inside the neighborhood page", () => {
    // Regression: the listing route used to be a child of the neighborhood route, whose
    // component renders no <Outlet />, so every listing URL showed the neighborhood page.
    const ids = matchIds("/rentals/embu/kangaru/bright-bedsitter-near-kangaru-gate-kg01");

    expect(ids.at(-1)).toBe("/_public/rentals/embu/$neighborhood/$slug");
    expect(ids).not.toContain("/_public/rentals/embu/$neighborhood/");
  });

  it("matches the neighborhood landing page", () => {
    expect(matchIds("/rentals/embu/kangaru").at(-1)).toBe("/_public/rentals/embu/$neighborhood/");
  });

  it.each([
    ["/requests", "/_public/requests"],
    ["/services", "/_public/services"],
    ["/login", "/_public/login"],
    ["/dashboard/tenant", "/dashboard/tenant"],
    ["/dashboard/landlord", "/dashboard/landlord"],
    ["/dashboard/admin", "/dashboard/admin"],
  ])("matches %s", (path, routeId) => {
    const ids = matchIds(path);
    expect(ids.at(-1)).toBe(routeId);
    expect(ids.at(-1)).not.toBe(rootRouteId);
  });

  it("puts every dashboard behind the guarded /dashboard layout", () => {
    expect(matchIds("/dashboard/admin")).toContain("/dashboard");
  });
});
