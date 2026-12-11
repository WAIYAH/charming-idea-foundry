import {
  GATE_LABELS,
  HOUSE_TYPE_LABELS,
  WATER_SOURCE_LABELS,
  type HouseType,
  type NeighborhoodStats,
  type PropertyDetail,
  type PropertySummary,
} from "./domain";
import { formatKes, formatRent } from "./format";
import { neighborhoodName, type Neighborhood } from "./neighborhoods";

export const SITE_NAME = "CribLink Embu";

export type Faq = { question: string; answer: string };

/**
 * Serialises JSON-LD for a <script type="application/ld+json"> element.
 * Listing text is written by landlords, so characters that could close the script element
 * or start HTML are escaped as \u sequences (still valid JSON).
 */
export function toJsonLdScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replaceAll(String.fromCharCode(0x2028), "\\u2028")
    .replaceAll(String.fromCharCode(0x2029), "\\u2029");
}

export function propertyPath(p: { neighborhood: string; slug: string }): string {
  return `/rentals/embu/${p.neighborhood}/${p.slug}`;
}

export function neighborhoodPath(slug: string): string {
  return `/rentals/embu/${slug}`;
}

export function absoluteUrl(baseUrl: string, pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${baseUrl.replace(/\/+$/, "")}/${pathOrUrl.replace(/^\/+/, "")}`;
}

const ROOMS: Record<HouseType, { rooms: number; bedrooms: number; schemaType: string }> = {
  single_room: { rooms: 1, bedrooms: 1, schemaType: "Room" },
  bedsitter: { rooms: 1, bedrooms: 0, schemaType: "Apartment" },
  one_bedroom: { rooms: 2, bedrooms: 1, schemaType: "Apartment" },
  two_bedroom: { rooms: 3, bedrooms: 2, schemaType: "Apartment" },
};

export function propertyFaqs(p: PropertySummary): Faq[] {
  const type = HOUSE_TYPE_LABELS[p.houseType].toLowerCase();
  return [
    {
      question: `How far is this ${type} from University of Embu?`,
      answer: `About ${p.walkingMinsUoem} minutes on foot to ${GATE_LABELS[p.nearestGate]}.`,
    },
    {
      question: "What water and power does it have?",
      answer: `${WATER_SOURCE_LABELS[p.waterSource]}. ${p.isTokenMeter ? "It has its own token electricity meter." : "There is no individual token meter listed."} ${p.hasWifi ? "It is Wi-Fi ready." : "Wi-Fi is not listed."}`,
    },
    {
      question: "How much are the rent and deposit?",
      answer: `Rent is ${formatRent(p.rentKes)} with a ${formatKes(p.depositKes)} deposit.`,
    },
    {
      question: "Is there a viewing fee?",
      answer: p.viewingFeeKes
        ? `Yes, ${formatKes(p.viewingFeeKes)}, paid by M-Pesa when you book. CribLink holds it in escrow and only releases it to the landlord after your tour; it is refunded if the tour is cancelled or the house is taken first.`
        : "No. Booking a Crib Tour for this home is free.",
    },
  ];
}

export function neighborhoodFaqs(n: Neighborhood, stats: NeighborhoodStats | undefined): Faq[] {
  const live: Faq[] = [];
  if (stats?.avgRentKes) {
    live.push({
      question: `What is the average rent in ${n.name}?`,
      answer: `Homes listed in ${n.name} on ${SITE_NAME} average ${formatRent(stats.avgRentKes)} across ${stats.listings} listings. Prices vary by home type.`,
    });
  }
  if (stats?.minWalkMins != null && stats.maxWalkMins != null) {
    live.push({
      question: `How far is ${n.name} from University of Embu?`,
      answer: `Listed homes are ${stats.minWalkMins}–${stats.maxWalkMins} minutes' walk from the nearest UoEm gate; most residents use ${GATE_LABELS[n.usualGate]}.`,
    });
  }
  live.push({
    question: `Are there vacant houses in ${n.name} right now?`,
    answer: stats?.vacant
      ? `Yes — ${stats.vacant} ${stats.vacant === 1 ? "home is" : "homes are"} marked vacant. Taken homes stay listed with a Taken badge so you can skip a wasted trip.`
      : `No vacant listings right now. Post a house request and local landlords can contact you.`,
  });
  return [...live, ...n.faqs];
}

export function faqJsonLd(faqs: Faq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

export function breadcrumbJsonLd(baseUrl: string, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(baseUrl, item.path),
    })),
  };
}

function listingNode(
  p: PropertySummary,
  baseUrl: string,
  extra: { description?: string; images?: string[] } = {},
) {
  const url = absoluteUrl(baseUrl, propertyPath(p));
  const rooms = ROOMS[p.houseType];
  const images = extra.images ?? (p.cover ? [absoluteUrl(baseUrl, p.cover.url)] : []);
  return {
    "@type": "RealEstateListing",
    "@id": `${url}#listing`,
    name: p.title,
    ...(extra.description ? { description: extra.description } : {}),
    url,
    datePosted: p.createdAt,
    dateModified: p.updatedAt,
    ...(images.length ? { image: images } : {}),
    offers: {
      "@type": "Offer",
      price: p.rentKes,
      priceCurrency: "KES",
      availability:
        p.status === "vacant" ? "https://schema.org/InStock" : "https://schema.org/SoldOut",
      businessFunction: "http://purl.org/goodrelations/v1#LeaseOut",
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: p.rentKes,
        priceCurrency: "KES",
        unitCode: "MON",
      },
    },
    about: {
      "@type": rooms.schemaType,
      name: `${HOUSE_TYPE_LABELS[p.houseType]} in ${neighborhoodName(p.neighborhood)}`,
      numberOfRooms: rooms.rooms,
      numberOfBedrooms: rooms.bedrooms,
      address: {
        "@type": "PostalAddress",
        addressLocality: `${neighborhoodName(p.neighborhood)}, Embu`,
        addressRegion: "Embu County",
        addressCountry: "KE",
      },
      amenityFeature: [
        {
          "@type": "LocationFeatureSpecification",
          name: WATER_SOURCE_LABELS[p.waterSource],
          value: true,
        },
        { "@type": "LocationFeatureSpecification", name: "Wi-Fi ready", value: p.hasWifi },
        {
          "@type": "LocationFeatureSpecification",
          name: "Token electricity meter",
          value: p.isTokenMeter,
        },
      ],
    },
  };
}

/** RealEstateListing + FAQPage + BreadcrumbList for a listing page. */
export function propertyJsonLd(p: PropertyDetail, baseUrl: string): object[] {
  const images = p.media
    .filter((m) => m.mediaType === "image")
    .map((m) => absoluteUrl(baseUrl, m.url));
  return [
    {
      "@context": "https://schema.org",
      ...listingNode(p, baseUrl, { description: p.description, images }),
    },
    faqJsonLd(propertyFaqs(p)),
    breadcrumbJsonLd(baseUrl, [
      { name: "Embu rentals", path: "/" },
      { name: neighborhoodName(p.neighborhood), path: neighborhoodPath(p.neighborhood) },
      { name: p.title, path: propertyPath(p) },
    ]),
  ];
}

/** ItemList of RealEstateListings + FAQPage + BreadcrumbList for a neighborhood page. */
export function neighborhoodJsonLd(
  n: Neighborhood,
  listings: PropertySummary[],
  faqs: Faq[],
  baseUrl: string,
): object[] {
  return [
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: `Rentals in ${n.name}, Embu`,
      numberOfItems: listings.length,
      itemListElement: listings.map((p, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: listingNode(p, baseUrl),
      })),
    },
    faqJsonLd(faqs),
    breadcrumbJsonLd(baseUrl, [
      { name: "Embu rentals", path: "/" },
      { name: n.name, path: neighborhoodPath(n.slug) },
    ]),
  ];
}
