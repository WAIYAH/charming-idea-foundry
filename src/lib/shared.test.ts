import { describe, expect, it } from "vitest";

import { isUpcomingTour } from "./dashboard-queries";
import { canOpenLandlordSection } from "./dashboard-sections";
import type { PropertyDetail, TourView } from "./domain";
import { formatKes, formatPhone, formatRent, initials, normalizeKenyanPhone } from "./format";
import { propertyFaqs, propertyJsonLd, toJsonLdScript } from "./seo";
import { propertyFiltersSchema, registerSchema } from "./validation";

describe("KES and phone formatting", () => {
  it("formats currency as KES", () => {
    expect(formatKes(6500)).toBe("KES 6,500");
    expect(formatRent(14500)).toBe("KES 14,500/mo");
  });

  it.each([
    ["0712345678", "254712345678"],
    ["0712 345 678", "254712345678"],
    ["+254 712-345-678", "254712345678"],
    ["254112345678", "254112345678"],
    ["712345678", "254712345678"],
  ])("normalises %s", (input, expected) => {
    expect(normalizeKenyanPhone(input)).toBe(expected);
  });

  it.each(["0812345678", "07123", "2547123456789", "hello"])("rejects %s", (input) => {
    expect(normalizeKenyanPhone(input)).toBeNull();
  });

  it("shows numbers in local format", () => {
    expect(formatPhone("254712345678")).toBe("0712 345 678");
  });
});

describe("validation", () => {
  it("coerces query-string filters and applies defaults", () => {
    expect(
      propertyFiltersSchema.parse({ neighborhood: "kangaru", max_rent: "7000", wifi: "true" }),
    ).toMatchObject({
      neighborhood: "kangaru",
      max_rent: 7000,
      wifi: true,
      status: "vacant",
      sort: "newest",
      page: 1,
    });
    expect(propertyFiltersSchema.safeParse({ neighborhood: "nairobi" }).success).toBe(false);
  });

  it("normalises the phone at sign-up and never allows admin sign-ups", () => {
    const ok = registerSchema.parse({
      fullName: "Jane Wanjiru",
      phone: "0712 345 678",
      password: "secret123",
      role: "tenant",
    });
    expect(ok.phone).toBe("254712345678");
    expect(ok.email).toBeNull();
    expect(registerSchema.safeParse({ ...ok, role: "admin" }).success).toBe(false);
  });
});

const listing: PropertyDetail = {
  id: "p1",
  slug: "bright-bedsitter-kg01",
  title: "Bright bedsitter",
  neighborhood: "kangaru",
  houseType: "bedsitter",
  rentKes: 6500,
  depositKes: 6500,
  viewingFeeKes: 200,
  walkingMinsUoem: 7,
  nearestGate: "kangaru_gate",
  waterSource: "borehole",
  hasWifi: true,
  isTokenMeter: true,
  status: "vacant",
  isVerifiedLandlord: true,
  hasVideo: true,
  cover: null,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  description: "Nice </script><script>alert(1)</script> & quiet",
  viewsCount: 10,
  moderationStatus: "approved",
  media: [
    {
      id: "m1",
      url: "/media/properties/p1/a.jpg",
      mediaType: "image",
      width: 1200,
      height: 800,
      altText: "Room",
      isPrimary: true,
      sortOrder: 0,
    },
  ],
  landlord: { firstName: "Mercy", isVerified: true },
  caretaker: null,
};

describe("JSON-LD", () => {
  it("escapes landlord text so it can't close the <script> element", () => {
    const script = toJsonLdScript(propertyJsonLd(listing, "https://criblink.example"));
    expect(script).not.toContain("</script>");
    expect(script).not.toContain("<");
    // Still valid JSON that decodes back to the original text.
    expect(JSON.parse(script)[0].description).toBe(listing.description);
  });

  it("describes the listing with absolute URLs and a KES offer", () => {
    const [node, faq, crumbs] = propertyJsonLd(listing, "https://criblink.example") as Record<
      string,
      unknown
    >[];
    expect(node?.["@type"]).toBe("RealEstateListing");
    expect(node?.["url"]).toBe(
      "https://criblink.example/rentals/embu/kangaru/bright-bedsitter-kg01",
    );
    expect(node?.["image"]).toEqual(["https://criblink.example/media/properties/p1/a.jpg"]);
    expect(node?.["offers"]).toMatchObject({
      price: 6500,
      priceCurrency: "KES",
      availability: "https://schema.org/InStock",
    });
    expect(faq?.["@type"]).toBe("FAQPage");
    expect(crumbs?.["itemListElement"]).toHaveLength(3);
  });

  it("explains the viewing-fee escrow in the FAQ", () => {
    const fee = propertyFaqs(listing).find((f) => f.question.includes("viewing fee"));
    expect(fee?.answer).toContain("KES 200");
    expect(
      propertyFaqs({ ...listing, viewingFeeKes: 0 }).find((f) => f.question.includes("viewing fee"))
        ?.answer,
    ).toMatch(/free/);
  });
});

describe("dashboard helpers", () => {
  it("builds avatar initials from the first and last names", () => {
    expect(initials("Mercy Wanjiku")).toBe("MW");
    expect(initials("  joyline  akinyi  muthoni ")).toBe("JM");
    expect(initials("Kevin")).toBe("K");
  });

  it("treats only future pending or confirmed tours as upcoming", () => {
    const now = Date.parse("2026-12-11T09:00:00Z");
    const tour = (status: TourView["status"], scheduledAt: string) =>
      ({ status, scheduledAt }) as TourView;
    expect(isUpcomingTour(tour("confirmed", "2026-12-12T09:00:00Z"), now)).toBe(true);
    expect(isUpcomingTour(tour("pending", "2026-12-12T09:00:00Z"), now)).toBe(true);
    expect(isUpcomingTour(tour("confirmed", "2026-12-10T09:00:00Z"), now)).toBe(false);
    expect(isUpcomingTour(tour("cancelled", "2026-12-12T09:00:00Z"), now)).toBe(false);
  });

  it("keeps caretakers out of the landlord-only sections", () => {
    expect(canOpenLandlordSection(false, "tours")).toBe(true);
    expect(canOpenLandlordSection(false, "money")).toBe(false);
    expect(canOpenLandlordSection(false, "caretakers")).toBe(false);
    expect(canOpenLandlordSection(true, "money")).toBe(true);
  });
});
