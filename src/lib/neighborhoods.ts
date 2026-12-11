import type { Gate, NeighborhoodSlug } from "./domain";

export type Neighborhood = {
  slug: NeighborhoodSlug;
  name: string;
  summary: string;
  /** Gate most homes in this area walk to. Exact minutes come from each listing. */
  usualGate: Gate;
  /** Editorial FAQs. Live facts (rent, vacancies, walking times) are added from D1 per page. */
  faqs: { question: string; answer: string }[];
};

export const NEIGHBORHOODS: Neighborhood[] = [
  {
    slug: "kangaru",
    name: "Kangaru",
    summary:
      "A student favourite right by the university gates, with shops, eateries and daily essentials close by.",
    usualGate: "kangaru_gate",
    faqs: [
      {
        question: "What types of homes are available in Kangaru?",
        answer:
          "Mostly single rooms and bedsitters for students, plus some one-bedroom homes. Use the home-type filter to narrow your search.",
      },
    ],
  },
  {
    slug: "bagik",
    name: "Bagik",
    summary:
      "Quieter streets and practical, budget-friendly rooms within easy reach of campus life.",
    usualGate: "main_gate",
    faqs: [
      {
        question: "Can I filter Bagik homes by water and Wi-Fi?",
        answer:
          "Yes. Search filters cover borehole or county water, Wi-Fi readiness and token meters.",
      },
    ],
  },
  {
    slug: "njukiri",
    name: "Njukiri",
    summary:
      "A greener residential area with roomier one- and two-bedroom homes and space to settle in.",
    usualGate: "main_gate",
    faqs: [
      {
        question: "Are Njukiri homes good for sharing?",
        answer:
          "Two-bedroom homes here are popular with friends who split rent. Check each listing for the deposit and utilities.",
      },
    ],
  },
  {
    slug: "kamiu",
    name: "Kamiu",
    summary:
      "Convenient neighbourhood living with handy routes toward the university and Embu Town.",
    usualGate: "kangaru_gate",
    faqs: [
      {
        question: "How do I arrange a viewing in Kamiu?",
        answer:
          "Open a listing and book a physical or live video Crib Tour. Any viewing fee is held in M-Pesa escrow until after the tour.",
      },
    ],
  },
  {
    slug: "blue-valley",
    name: "Blue Valley",
    summary: "A calm residential choice for renters looking for extra space near Embu amenities.",
    usualGate: "kangaru_gate",
    faqs: [
      {
        question: "Are Blue Valley listings verified?",
        answer:
          "Listings show a verified badge when an admin has checked the landlord or caretaker. Report anything suspicious from the listing page.",
      },
    ],
  },
  {
    slug: "embu-town",
    name: "Embu Town",
    summary: "Town convenience, services and transport connections, a little further from campus.",
    usualGate: "main_gate",
    faqs: [
      {
        question: "Is Embu Town a good base for students?",
        answer:
          "It offers town services and matatu connections; compare each listing's walking time to campus before you book.",
      },
    ],
  },
];

const BY_SLUG = new Map(NEIGHBORHOODS.map((n) => [n.slug, n]));

export function getNeighborhood(slug: string): Neighborhood | undefined {
  return BY_SLUG.get(slug as NeighborhoodSlug);
}

export function neighborhoodName(slug: string): string {
  return getNeighborhood(slug)?.name ?? slug;
}
