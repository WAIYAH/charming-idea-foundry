// Shared by the Worker (API, SSR loaders) and the browser. Keep it free of runtime imports
// from either side so both bundles can use it.

export const NEIGHBORHOOD_SLUGS = [
  "kangaru",
  "bagik",
  "njukiri",
  "kamiu",
  "blue-valley",
  "embu-town",
] as const;
export type NeighborhoodSlug = (typeof NEIGHBORHOOD_SLUGS)[number];

export const HOUSE_TYPES = ["single_room", "bedsitter", "one_bedroom", "two_bedroom"] as const;
export type HouseType = (typeof HOUSE_TYPES)[number];
export const HOUSE_TYPE_LABELS: Record<HouseType, string> = {
  single_room: "Single room",
  bedsitter: "Bedsitter",
  one_bedroom: "1 bedroom",
  two_bedroom: "2 bedroom",
};

export const GATES = ["main_gate", "kangaru_gate"] as const;
export type Gate = (typeof GATES)[number];
export const GATE_LABELS: Record<Gate, string> = {
  main_gate: "UoEm Main Gate",
  kangaru_gate: "Kangaru Gate",
};

export const WATER_SOURCES = ["borehole", "county", "both"] as const;
export type WaterSource = (typeof WATER_SOURCES)[number];
export const WATER_SOURCE_LABELS: Record<WaterSource, string> = {
  borehole: "Borehole water",
  county: "County water",
  both: "Borehole + county water",
};

export const ROLES = ["tenant", "landlord", "caretaker", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const PROPERTY_STATUSES = ["vacant", "taken"] as const;
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

export const MODERATION_STATUSES = ["pending", "approved", "suspended"] as const;
export type ModerationStatus = (typeof MODERATION_STATUSES)[number];

export const TOUR_TYPES = ["physical", "video"] as const;
export type TourType = (typeof TOUR_TYPES)[number];
export const TOUR_TYPE_LABELS: Record<TourType, string> = {
  physical: "Physical tour",
  video: "Live video tour",
};

export const TOUR_STATUSES = ["pending", "confirmed", "completed", "cancelled"] as const;
export type TourStatus = (typeof TOUR_STATUSES)[number];

export const ESCROW_STATUSES = [
  "pending",
  "held",
  "released",
  "refunded",
  "disputed",
  "failed",
] as const;
export type EscrowStatus = (typeof ESCROW_STATUSES)[number];
export const ESCROW_STATUS_LABELS: Record<EscrowStatus, string> = {
  pending: "Awaiting M-Pesa payment",
  held: "Held in escrow",
  released: "Released to landlord",
  refunded: "Refunded",
  disputed: "Under dispute",
  failed: "Payment failed",
};

export const SERVICE_CATEGORIES = ["movers", "cleaners", "gas_water", "wifi"] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];
export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  movers: "Movers & pickups",
  cleaners: "Cleaning & mama fua",
  gas_water: "Gas & water refills",
  wifi: "Wi-Fi installers",
};

export const REPORT_REASONS = ["fake", "scam", "taken", "wrong_price", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  fake: "Listing looks fake",
  scam: "Asked for money outside CribLink",
  taken: "House is already taken",
  wrong_price: "Wrong rent or fees",
  other: "Something else",
};

export const REQUEST_STATUSES = ["open", "fulfilled"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const INQUIRY_CHANNELS = ["whatsapp", "in_app"] as const;
export type InquiryChannel = (typeof INQUIRY_CHANNELS)[number];

export const PROPERTY_SORTS = ["newest", "rent_asc", "rent_desc", "walk_asc"] as const;
export type PropertySort = (typeof PROPERTY_SORTS)[number];

// ---------------------------------------------------------------------------
// API response shapes
// ---------------------------------------------------------------------------

export type SessionUser = {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  role: Role;
  isVerified: boolean;
  landlordId: string | null;
  canUpdateVacancy: boolean;
  canHostTours: boolean;
};

export type MediaItem = {
  id: string;
  url: string;
  mediaType: "image" | "video";
  width: number | null;
  height: number | null;
  altText: string;
  isPrimary: boolean;
  sortOrder: number;
};

export type PropertySummary = {
  id: string;
  slug: string;
  title: string;
  neighborhood: NeighborhoodSlug;
  houseType: HouseType;
  rentKes: number;
  depositKes: number;
  viewingFeeKes: number;
  walkingMinsUoem: number;
  nearestGate: Gate;
  waterSource: WaterSource;
  hasWifi: boolean;
  isTokenMeter: boolean;
  status: PropertyStatus;
  isVerifiedLandlord: boolean;
  hasVideo: boolean;
  cover: MediaItem | null;
  createdAt: string;
  updatedAt: string;
};

export type PersonBadge = { firstName: string; isVerified: boolean };

export type PropertyDetail = PropertySummary & {
  description: string;
  viewsCount: number;
  moderationStatus: ModerationStatus;
  media: MediaItem[];
  landlord: PersonBadge;
  caretaker: PersonBadge | null;
};

export type PropertyListResponse = {
  items: PropertySummary[];
  total: number;
  page: number;
  pageSize: number;
};

export type ManagedProperty = PropertySummary & {
  description: string;
  moderationStatus: ModerationStatus;
  viewsCount: number;
  caretakerId: string | null;
  caretakerName: string | null;
  media: MediaItem[];
};

export type EscrowView = {
  id: string;
  amountKes: number;
  platformFeeKes: number;
  netPayoutKes: number;
  status: EscrowStatus;
  mpesaReceipt: string | null;
  disputeReason: string | null;
  updatedAt: string;
};

export type TourView = {
  id: string;
  property: { id: string; slug: string; title: string; neighborhood: NeighborhoodSlug };
  tourType: TourType;
  scheduledAt: string;
  status: TourStatus;
  meetingUrl: string | null;
  completedAt: string | null;
  createdAt: string;
  tenant: { fullName: string; phone: string };
  host: { fullName: string; phone: string };
  escrow: EscrowView | null;
};

export type HousingRequestView = {
  id: string;
  tenantFirstName: string;
  neighborhood: NeighborhoodSlug;
  houseType: HouseType;
  maxBudgetKes: number;
  requirements: string;
  status: RequestStatus;
  createdAt: string;
  responseCount: number;
};

export type RequestResponseView = {
  id: string;
  requestId: string;
  landlord: PersonBadge & { phone: string };
  property: { slug: string; title: string; neighborhood: NeighborhoodSlug; rentKes: number } | null;
  message: string;
  createdAt: string;
};

export type MyHousingRequest = HousingRequestView & { responses: RequestResponseView[] };

export type MoveInService = {
  id: string;
  businessName: string;
  category: ServiceCategory;
  phone: string;
  neighborhood: NeighborhoodSlug;
  description: string;
  rating: number;
  isVerified: boolean;
};

export type LeadView = {
  id: string;
  propertyId: string;
  propertyTitle: string;
  name: string;
  phone: string;
  message: string;
  channel: InquiryChannel;
  createdAt: string;
};

export type CaretakerView = {
  id: string;
  fullName: string;
  phone: string;
  isActive: boolean;
  isVerified: boolean;
  canUpdateVacancy: boolean;
  canHostTours: boolean;
  propertyIds: string[];
};

export type TenantOverview = {
  saved: PropertySummary[];
  tours: TourView[];
  requests: MyHousingRequest[];
  /** Mock M-Pesa (local development, client demo): unpaid tours get "Simulate payment". */
  paymentsSimulated: boolean;
};

export type LandlordOverview = {
  properties: ManagedProperty[];
  tours: TourView[];
  leads: LeadView[];
  matchingRequests: HousingRequestView[];
  kpis: {
    listings: number;
    vacant: number;
    upcomingTours: number;
    leads30d: number;
    views: number;
  };
};

export type FinanceTransaction = EscrowView & {
  tourId: string;
  propertyTitle: string;
  tenantName: string;
  landlordName: string;
  createdAt: string;
};

export type FinanceSummary = {
  scope: "landlord" | "platform";
  totals: Record<EscrowStatus, number> & { platformRevenueKes: number; netEarnedKes: number };
  transactions: FinanceTransaction[];
};

export type NeighborhoodStats = {
  neighborhood: NeighborhoodSlug;
  listings: number;
  vacant: number;
  taken: number;
  occupancyRate: number;
  avgRentKes: number | null;
  minWalkMins: number | null;
  maxWalkMins: number | null;
  searches30d: number;
  openRequests: number;
  views: number;
};

export type AdminReports = {
  kpis: {
    approvedListings: number;
    vacant: number;
    taken: number;
    occupancyRate: number;
    tenants: number;
    landlords: number;
    caretakers: number;
    searches30d: number;
    openRequests: number;
  };
  neighborhoods: NeighborhoodStats[];
  rentByType: {
    neighborhood: NeighborhoodSlug;
    houseType: HouseType;
    avgRentKes: number;
    listings: number;
  }[];
  rentTrend: {
    month: string;
    neighborhood: NeighborhoodSlug;
    avgRentKes: number;
    listings: number;
  }[];
  escrow: {
    byStatus: Record<EscrowStatus, { count: number; amountKes: number }>;
    platformRevenueKes: number;
  };
};

export type ModerationQueue = {
  pendingUsers: {
    id: string;
    fullName: string;
    phone: string;
    role: Role;
    createdAt: string;
    listings: number;
  }[];
  pendingListings: (PropertySummary & { landlordName: string })[];
  openReports: {
    id: string;
    property: {
      id: string;
      slug: string;
      title: string;
      neighborhood: NeighborhoodSlug;
      moderationStatus: ModerationStatus;
    };
    reason: ReportReason;
    details: string;
    createdAt: string;
  }[];
  disputes: {
    escrowId: string;
    tourId: string;
    propertyTitle: string;
    tenantName: string;
    landlordName: string;
    amountKes: number;
    disputeReason: string | null;
    updatedAt: string;
  }[];
};

export type ApiErrorBody = {
  error: { code: string; message: string; fields?: Record<string, string> };
};
