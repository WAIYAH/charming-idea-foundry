import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
function matchIds(path: string) {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
  return router.matchRoutes(path).map((match) => match.routeId as string);
}

describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    expect(matchIds("/").at(-1)).not.toBe(rootRouteId);
  });

  it("renders a listing page on its own, not inside the neighborhood page", () => {
    // Regression: the listing route used to be generated as a child of the neighborhood
    // route, whose component renders no <Outlet />, so every listing URL showed the
    // neighborhood page instead.
    const ids = matchIds("/rentals/embu/kangaru/bright-bedsitter-near-kangaru-gate-101");

    expect(ids.at(-1)).toBe("/rentals/embu/$neighborhood/$slug");
    expect(ids).not.toContain("/rentals/embu/$neighborhood");
    expect(ids).not.toContain("/rentals/embu/$neighborhood/");
  });

  it("matches the neighborhood landing page", () => {
    expect(matchIds("/rentals/embu/kangaru").at(-1)).toBe("/rentals/embu/$neighborhood/");
  });
});
