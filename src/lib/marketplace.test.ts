import { describe, expect, it } from "vitest";

import { defaultFilters, filterListings, listings } from "./marketplace";

describe("marketplace search rules", () => {
  it("keeps homes within the selected rent, neighborhood, type and walking limits", () => {
    const matches = filterListings(listings, {
      ...defaultFilters,
      neighborhood: "kangaru",
      type: "Bedsitter",
      maxRent: 7000,
      maxWalkingMinutes: 10,
    });

    expect(matches.map((listing) => listing.id)).toEqual(["kangaru-bedsitter-1"]);
  });

  it("honors water and Wi-Fi filters and hides occupied homes by default", () => {
    const matches = filterListings(listings, {
      ...defaultFilters,
      water: true,
      wifi: true,
    });

    expect(matches.every((listing) => listing.status === "vacant" && listing.wifiReady)).toBe(true);
    expect(matches.map((listing) => listing.id)).not.toContain("embu-town-single-5");
  });

  it("shows single rooms within the stated KES 3,000–4,500 sample range", () => {
    const matches = filterListings(listings, {
      ...defaultFilters,
      type: "Single room",
      maxRent: 4500,
    });

    expect(matches.map((listing) => listing.rent)).toEqual([3800]);
  });
});