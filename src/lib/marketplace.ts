export type HouseType = "Single room" | "Bedsitter" | "1 bedroom";
export type ListingStatus = "vacant" | "occupied";

export type Listing = {
  id: string;
  slug: string;
  title: string;
  neighborhood: string;
  neighborhoodSlug: string;
  type: HouseType;
  rent: number;
  walkingMinutes: number;
  walkingGate: string;
  waterSource: "Borehole" | "County water";
  wifiReady: boolean;
  tokenMeter: boolean;
  verified: boolean;
  status: ListingStatus;
  image: string;
  imageAlt: string;
  videoUrl: string;
  description: string;
  bedrooms: number;
  bathrooms: number;
  landlord: string;
  owner: "you" | "other";
  viewingFee: number;
};

export type MarketplaceFilters = {
  query: string;
  neighborhood: string;
  type: HouseType | "any";
  maxRent: number;
  maxWalkingMinutes: number;
  water: boolean;
  wifi: boolean;
  vacantOnly: boolean;
};

export type Neighborhood = {
  slug: string;
  name: string;
  summary: string;
  walkingRange: string;
  averageRent: string;
  faqs: { question: string; answer: string }[];
};

export type MoveInService = {
  id: string;
  name: string;
  category: string;
  detail: string;
  icon: "movers" | "cleaning" | "gas" | "wifi";
  availability: string;
};

const demoVideoUrl =
  "https://videos.pexels.com/video-files/3769951/3769951-hd_1920_1080_25fps.mp4";

export const neighborhoods: Neighborhood[] = [
  {
    slug: "kangaru",
    name: "Kangaru",
    summary: "A student-favourite pocket close to the university gates, shops and daily essentials.",
    walkingRange: "5–12 min to UoEm",
    averageRent: "KES 6,500",
    faqs: [
      { question: "How far is Kangaru from University of Embu?", answer: "Many homes are a short 5–12 minute walk from a University of Embu gate. Check each listing for its exact walking estimate." },
      { question: "What types of homes are listed in Kangaru?", answer: "Sample listings include single rooms, bedsitters and one-bedroom homes. Availability and rent should be confirmed with the lister." },
    ],
  },
  {
    slug: "bagik",
    name: "Bagik",
    summary: "Quieter streets and practical room options within easy reach of campus life.",
    walkingRange: "10–18 min to UoEm",
    averageRent: "KES 4,200",
    faqs: [
      { question: "Is Bagik walkable to campus?", answer: "Walking times vary by street; sample homes are about 10–18 minutes from UoEm." },
      { question: "Can I filter for water and Wi-Fi?", answer: "Yes. Use the home search to narrow listings by water source and Wi-Fi readiness." },
    ],
  },
  {
    slug: "njukiri",
    name: "Njukiri",
    summary: "A greener residential area with a mix of compact homes and more room to settle in.",
    walkingRange: "12–20 min to UoEm",
    averageRent: "KES 10,500",
    faqs: [
      { question: "What is the typical rent in Njukiri?", answer: "Sample prices on CribLink Embu sit within the requested local ranges; always confirm the latest rent with the lister." },
      { question: "Are utilities shown on listings?", answer: "Listings indicate water source, Wi-Fi readiness and token-meter availability where supplied." },
    ],
  },
  {
    slug: "kamiu",
    name: "Kamiu",
    summary: "Convenient neighborhood living with handy routes toward the university and Embu Town.",
    walkingRange: "8–16 min to UoEm",
    averageRent: "KES 7,500",
    faqs: [
      { question: "How do I arrange a viewing in Kamiu?", answer: "Open a home listing and request a physical or live-video Crib Tour." },
      { question: "How can I avoid visiting a taken house?", answer: "Check the visible availability badge before booking and message the lister to confirm." },
    ],
  },
  {
    slug: "blue-valley",
    name: "Blue Valley",
    summary: "A calm residential choice for renters looking for extra space near Embu amenities.",
    walkingRange: "8–18 min to UoEm",
    averageRent: "KES 12,000",
    faqs: [
      { question: "Can I find a one-bedroom in Blue Valley?", answer: "Yes, the sample homes include one-bedroom options; use the type filter to find them." },
      { question: "Are these listings verified?", answer: "Listings marked with a verification badge represent the sample verified-lister experience." },
    ],
  },
  {
    slug: "embu-town",
    name: "Embu Town",
    summary: "Town convenience, services and transport connections in one easy-to-reach location.",
    walkingRange: "15–25 min to UoEm",
    averageRent: "KES 8,000",
    faqs: [
      { question: "Is Embu Town a good base for students?", answer: "It offers town services and transport connections; compare each listing's walking time to campus." },
      { question: "Do listings show the rent in Kenyan shillings?", answer: "Yes. All sample rents are shown in KES per month." },
    ],
  },
];

export const listings: Listing[] = [
  {
    id: "kangaru-bedsitter-1",
    slug: "bright-bedsitter-near-kangaru-gate-101",
    title: "Bright bedsitter near Kangaru Gate",
    neighborhood: "Kangaru",
    neighborhoodSlug: "kangaru",
    type: "Bedsitter",
    rent: 6500,
    walkingMinutes: 7,
    walkingGate: "Kangaru Gate",
    waterSource: "Borehole",
    wifiReady: true,
    tokenMeter: true,
    verified: true,
    status: "vacant",
    image: "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1100&q=85",
    imageAlt: "Bright, furnished bedsitter with a sofa and a large window",
    videoUrl: demoVideoUrl,
    description: "An airy, easy-to-maintain bedsitter with a secure entrance and reliable borehole water. Shops and a matatu stop are a short walk away.",
    bedrooms: 1,
    bathrooms: 1,
    landlord: "Mercy Wanjiku",
    owner: "other",
    viewingFee: 200,
  },
  {
    id: "bagik-single-2",
    slug: "sunny-single-room-in-bagik-204",
    title: "Sunny single room in Bagik",
    neighborhood: "Bagik",
    neighborhoodSlug: "bagik",
    type: "Single room",
    rent: 3800,
    walkingMinutes: 12,
    walkingGate: "Main Gate",
    waterSource: "County water",
    wifiReady: false,
    tokenMeter: true,
    verified: true,
    status: "vacant",
    image: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1100&q=85",
    imageAlt: "Neat, sunlit single room with a bed and simple furnishings",
    videoUrl: demoVideoUrl,
    description: "A tidy room in a calm compound, with a token meter and county water connection. A good fit for a simple campus routine.",
    bedrooms: 1,
    bathrooms: 1,
    landlord: "Peter Kariuki",
    owner: "you",
    viewingFee: 0,
  },
  {
    id: "njukiri-one-bed-3",
    slug: "quiet-one-bedroom-in-njukiri-315",
    title: "Quiet one-bedroom in Njukiri",
    neighborhood: "Njukiri",
    neighborhoodSlug: "njukiri",
    type: "1 bedroom",
    rent: 12000,
    walkingMinutes: 16,
    walkingGate: "Main Gate",
    waterSource: "Borehole",
    wifiReady: true,
    tokenMeter: true,
    verified: true,
    status: "vacant",
    image: "https://images.unsplash.com/photo-1494526585095-c41746248156?auto=format&fit=crop&w=1100&q=85",
    imageAlt: "Modern one-bedroom rental with a bright living area",
    videoUrl: demoVideoUrl,
    description: "A comfortable one-bedroom with a separate living area, borehole water and Wi-Fi readiness. The compound has a gated entrance.",
    bedrooms: 1,
    bathrooms: 1,
    landlord: "Anne Muthoni",
    owner: "other",
    viewingFee: 0,
  },
  {
    id: "kamiu-bedsitter-4",
    slug: "secure-bedsitter-in-kamiu-402",
    title: "Secure bedsitter in Kamiu",
    neighborhood: "Kamiu",
    neighborhoodSlug: "kamiu",
    type: "Bedsitter",
    rent: 7500,
    walkingMinutes: 9,
    walkingGate: "Kangaru Gate",
    waterSource: "Borehole",
    wifiReady: true,
    tokenMeter: true,
    verified: true,
    status: "vacant",
    image: "https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1100&q=85",
    imageAlt: "Cozy, modern bedsitter with a kitchenette and natural light",
    videoUrl: demoVideoUrl,
    description: "A well-kept bedsitter in a secure compound. The lister confirms borehole water and Wi-Fi readiness for a smooth move-in.",
    bedrooms: 1,
    bathrooms: 1,
    landlord: "John Mwangi",
    owner: "you",
    viewingFee: 0,
  },
  {
    id: "embu-town-single-5",
    slug: "affordable-room-near-embu-town-510",
    title: "Affordable room near Embu Town",
    neighborhood: "Embu Town",
    neighborhoodSlug: "embu-town",
    type: "Single room",
    rent: 4200,
    walkingMinutes: 22,
    walkingGate: "Main Gate",
    waterSource: "County water",
    wifiReady: true,
    tokenMeter: true,
    verified: false,
    status: "occupied",
    image: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=1100&q=85",
    imageAlt: "Simple single-room rental with a window and clean flooring",
    videoUrl: demoVideoUrl,
    description: "An affordable room close to town services. This sample listing is marked occupied so house hunters can skip an unnecessary visit.",
    bedrooms: 1,
    bathrooms: 1,
    landlord: "James Njeru",
    owner: "other",
    viewingFee: 0,
  },
  {
    id: "blue-valley-one-bed-6",
    slug: "spacious-one-bedroom-in-blue-valley-606",
    title: "Spacious one-bedroom in Blue Valley",
    neighborhood: "Blue Valley",
    neighborhoodSlug: "blue-valley",
    type: "1 bedroom",
    rent: 14500,
    walkingMinutes: 11,
    walkingGate: "Kangaru Gate",
    waterSource: "Borehole",
    wifiReady: true,
    tokenMeter: false,
    verified: true,
    status: "vacant",
    image: "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1100&q=85",
    imageAlt: "Spacious apartment with a modern living room and warm natural light",
    videoUrl: demoVideoUrl,
    description: "A larger one-bedroom for renters who want a little more room. Borehole water, Wi-Fi readiness and a verified caretaker are indicated.",
    bedrooms: 1,
    bathrooms: 1,
    landlord: "Lucy Nthiga",
    owner: "you",
    viewingFee: 0,
  },
];

export const moveInServices: MoveInService[] = [
  { id: "movers", name: "Embu Move Crew", category: "Movers & pickups", detail: "Small moves, campus pickups and room-to-room help.", icon: "movers", availability: "Same-week bookings" },
  { id: "cleaning", name: "Fresh Start Mama Fua", category: "Cleaning & laundry", detail: "Move-in cleans, laundry and regular room care.", icon: "cleaning", availability: "Ask about open slots" },
  { id: "gas", name: "Town Gas & Water", category: "Gas & water refills", detail: "Household gas and water refill delivery around Embu.", icon: "gas", availability: "Delivery enquiry" },
  { id: "wifi", name: "Embu Wi-Fi Setup", category: "Wi-Fi installers", detail: "Compare home internet options and setup support.", icon: "wifi", availability: "Installation enquiry" },
];

export const defaultFilters: MarketplaceFilters = {
  query: "",
  neighborhood: "",
  type: "any",
  maxRent: 15000,
  maxWalkingMinutes: 30,
  water: false,
  wifi: false,
  vacantOnly: true,
};

export function filterListings(items: Listing[], filters: MarketplaceFilters): Listing[] {
  const query = filters.query.trim().toLowerCase();

  return items.filter((listing) => {
    const matchesQuery =
      !query ||
      `${listing.title} ${listing.neighborhood} ${listing.type} ${listing.walkingGate}`
        .toLowerCase()
        .includes(query);

    return (
      matchesQuery &&
      (!filters.neighborhood || listing.neighborhoodSlug === filters.neighborhood) &&
      (filters.type === "any" || listing.type === filters.type) &&
      listing.rent <= filters.maxRent &&
      listing.walkingMinutes <= filters.maxWalkingMinutes &&
      (!filters.water || Boolean(listing.waterSource)) &&
      (!filters.wifi || listing.wifiReady) &&
      (!filters.vacantOnly || listing.status === "vacant")
    );
  });
}

export function getListingBySlug(slug: string): Listing | undefined {
  return listings.find((listing) => listing.slug === slug);
}

export function getNeighborhoodBySlug(slug: string): Neighborhood | undefined {
  return neighborhoods.find((neighborhood) => neighborhood.slug === slug);
}

// Repository contract keeps the mock UI ready to connect to Cloudflare D1 and R2 later.
export type MarketplaceRepository = {
  listListings(filters: MarketplaceFilters): Promise<Listing[]>;
  getListing(slug: string): Promise<Listing | undefined>;
  saveListing(listing: Omit<Listing, "id">): Promise<Listing>;
  setListingStatus(id: string, status: ListingStatus): Promise<void>;
};