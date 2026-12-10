import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BedDouble,
  Bookmark,
  CalendarDays,
  Check,
  ChevronDown,
  CircleDollarSign,
  Clock3,
  Droplets,
  Filter,
  Heart,
  Home,
  HousePlus,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  MoreHorizontal,
  Play,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  UsersRound,
  Video,
  Wallet,
  Wifi,
  Wrench,
  X,
} from "lucide-react";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";

import {
  defaultFilters,
  filterListings,
  listings as sampleListings,
  moveInServices,
  neighborhoods,
  type HouseType,
  type Listing,
  type ListingStatus,
  type MarketplaceFilters,
} from "@/lib/marketplace";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CribLink Embu | Trusted homes near UoEm" },
      { name: "description", content: "Find a verified rental, book a Crib Tour, or ask local landlords for the home you need around University of Embu." },
      { property: "og:title", content: "CribLink Embu | Trusted homes near UoEm" },
      { property: "og:description", content: "Find a verified rental, book a Crib Tour, or ask local landlords for the home you need around University of Embu." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

type Role = "hunter" | "landlord" | "admin";
type AppView = "discover" | "saved" | "tours" | "requests" | "services" | "landlord" | "admin";
type ModalState =
  | { type: "tour"; listing: Listing }
  | { type: "video"; listing: Listing }
  | { type: "chat"; listing?: Listing }
  | { type: "request" }
  | { type: "listing" }
  | { type: "service"; serviceId: string }
  | { type: "dispute" };

type Tour = {
  id: string;
  listingTitle: string;
  neighborhood: string;
  date: string;
  time: string;
  type: string;
  escrow: string;
  fee: number;
};

type HousingRequest = {
  id: string;
  title: string;
  neighborhood: string;
  budget: string;
  details: string;
  offers: number;
};

const initialTours: Tour[] = [
  { id: "tour-1", listingTitle: "Bright bedsitter near Kangaru Gate", neighborhood: "Kangaru", date: "Fri, 12 Dec", time: "10:30 AM", type: "Physical tour", escrow: "Held in Escrow", fee: 200 },
  { id: "tour-2", listingTitle: "Quiet one-bedroom in Njukiri", neighborhood: "Njukiri", date: "Sat, 13 Dec", time: "2:00 PM", type: "Live-video tour", escrow: "No fee required", fee: 0 },
];

const initialRequests: HousingRequest[] = [
  { id: "req-1", title: "Bedsitter with reliable water", neighborhood: "Kangaru", budget: "KES 5,500–7,000", details: "Move in before the next semester. Borehole or dependable county water preferred.", offers: 3 },
  { id: "req-2", title: "Single room near the Main Gate", neighborhood: "Bagik", budget: "Up to KES 4,500", details: "Token meter preferred, secure compound and a short walk to campus.", offers: 1 },
];

const escrowOptions = ["Pending", "Held in Escrow", "Released After Tour", "Disputed/Refunded"];

function Index() {
  const [role, setRole] = useState<Role>("hunter");
  const [view, setView] = useState<AppView>("discover");
  const [filters, setFilters] = useState<MarketplaceFilters>(defaultFilters);
  const [showFilters, setShowFilters] = useState(false);
  const [marketListings, setMarketListings] = useState(sampleListings);
  const [myListings, setMyListings] = useState(sampleListings.filter((listing) => listing.owner === "you"));
  const [savedIds, setSavedIds] = useState<string[]>(["kangaru-bedsitter-1", "kamiu-bedsitter-4"]);
  const [tours, setTours] = useState(initialTours);
  const [requests, setRequests] = useState(initialRequests);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [notice, setNotice] = useState("");
  const [serviceEnquiries, setServiceEnquiries] = useState<string[]>([]);
  const [approvedIds, setApprovedIds] = useState<string[]>(["kangaru-bedsitter-1", "bagik-single-2"]);
  const [messages, setMessages] = useState<string[]>(["Hi! Is the borehole water available every day?"]);

  const filteredListings = useMemo(() => filterListings(marketListings, filters), [marketListings, filters]);
  const savedListings = marketListings.filter((listing) => savedIds.includes(listing.id));
  const myHomes = marketListings.filter((listing) => listing.owner === "you");
  const selectedService = modal?.type === "service" ? moveInServices.find((service) => service.id === modal.serviceId) : undefined;

  const showNotice = (message: string) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3200);
  };

  const changeRole = (nextRole: Role) => {
    setRole(nextRole);
    setView(nextRole === "hunter" ? "discover" : nextRole);
  };

  const toggleSaved = (id: string) => {
    setSavedIds((current) => current.includes(id) ? current.filter((savedId) => savedId !== id) : [...current, id]);
    showNotice(savedIds.includes(id) ? "Removed from your saved homes" : "Saved for later");
  };

  const updateAvailability = (id: string, status: ListingStatus) => {
    setMarketListings((current) => current.map((listing) => listing.id === id ? { ...listing, status } : listing));
    setMyListings((current) => current.map((listing) => listing.id === id ? { ...listing, status } : listing));
    showNotice(status === "occupied" ? "Marked as taken. House hunters will see it right away." : "Marked as vacant and ready for new viewings.");
  };

  const handleTourRequest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (modal?.type !== "tour") return;
    const values = new FormData(event.currentTarget);
    const date = values.get("date")?.toString() || "Next available day";
    const time = values.get("time")?.toString() || "10:00 AM";
    const type = values.get("tourType")?.toString() || "Physical tour";
    const fee = modal.listing.viewingFee;
    setTours((current) => [{
      id: `tour-${Date.now()}`,
      listingTitle: modal.listing.title,
      neighborhood: modal.listing.neighborhood,
      date,
      time,
      type,
      escrow: fee ? "Pending" : "No fee required",
      fee,
    }, ...current]);
    setModal(null);
    showNotice(fee ? "Tour requested. The viewing fee is pending; no payment was taken." : "Tour request sent to the lister.");
  };

  const handleRequestSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const neighborhood = values.get("neighborhood")?.toString() || "Kangaru";
    const type = values.get("houseType")?.toString() || "Bedsitter";
    const budget = values.get("budget")?.toString() || "KES 5,500–7,000";
    const details = values.get("details")?.toString() || "Open to verified listings with clear utility details.";
    setRequests((current) => [{ id: `req-${Date.now()}`, title: `${type} wanted in ${neighborhood}`, neighborhood, budget, details, offers: 0 }, ...current]);
    setModal(null);
    setView("requests");
    showNotice("Your housing request is posted in this demo.");
  };

  const handleListingSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const title = values.get("title")?.toString().trim() || "New Embu rental listing";
    const neighborhood = neighborhoods.find((item) => item.slug === values.get("neighborhood")) || neighborhoods[0]!;
    const rent = Number(values.get("rent")?.toString() || 6500);
    const videoFile = values.get("video");
    const imageFile = values.get("photos");
    const newListing: Listing = {
      ...sampleListings[0]!,
      id: `new-${Date.now()}`,
      slug: `local-draft-${Date.now()}`,
      title,
      neighborhood: neighborhood.name,
      neighborhoodSlug: neighborhood.slug,
      type: (values.get("houseType")?.toString() || "Bedsitter") as HouseType,
      rent,
      image: imageFile instanceof File && imageFile.size > 0 ? URL.createObjectURL(imageFile) : sampleListings[0]!.image,
      videoUrl: videoFile instanceof File && videoFile.size > 0 ? URL.createObjectURL(videoFile) : sampleListings[0]!.videoUrl,
      imageAlt: `${title} rental listing in ${neighborhood.name}`,
      owner: "you",
      landlord: "You",
      status: "vacant",
      verified: false,
    };
    setMyListings((current) => [newListing, ...current]);
    setModal(null);
    setView("landlord");
    showNotice("Your listing draft is ready on this device. Connect a data service to publish it for everyone.");
  };

  const handleChatSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const message = values.get("message")?.toString().trim();
    if (message) {
      setMessages((current) => [...current, message]);
      event.currentTarget.reset();
    }
  };

  const handleServiceEnquiry = (serviceId: string) => {
    setServiceEnquiries((current) => current.includes(serviceId) ? current : [...current, serviceId]);
    setModal(null);
    showNotice("Enquiry noted. Choose WhatsApp to contact this local service directly.");
  };

  const sideNav = [
    { id: "discover" as const, label: "Explore homes", icon: Home },
    { id: "saved" as const, label: "Saved homes", icon: Bookmark, count: savedIds.length },
    { id: "tours" as const, label: "Crib Tours", icon: CalendarDays, count: tours.length },
    { id: "requests" as const, label: "House requests", icon: MessageCircle },
    { id: "services" as const, label: "Move-in services", icon: Wrench },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen max-w-[1680px]">
        <aside className="sticky top-0 hidden h-screen w-[252px] shrink-0 flex-col border-r border-border/80 bg-card px-5 py-6 lg:flex">
          <div className="mb-9 px-2">
            <p className="font-display text-[22px] font-extrabold tracking-[-0.06em] text-foreground">criblink<span className="text-primary">.</span></p>
            <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Embu · homes made closer</p>
          </div>
          <div className="mb-7 rounded-2xl bg-emerald-soft p-3.5">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-primary">
              <MapPin size={14} /> Your search area
            </div>
            <p className="mt-1.5 font-display text-sm font-bold">University of Embu</p>
            <p className="mt-0.5 text-xs text-muted-foreground">Kangaru, Embu County</p>
          </div>
          <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Your space</p>
          <nav aria-label="Main navigation" className="space-y-1">
            {sideNav.map((item) => {
              const Icon = item.icon;
              return (
                <button key={item.id} onClick={() => setView(item.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${view === item.id ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>
                  <Icon size={17} />
                  <span className="flex-1">{item.label}</span>
                  {item.count ? <span className={`rounded-full px-2 py-0.5 text-[10px] ${view === item.id ? "bg-primary-foreground/15" : "bg-muted"}`}>{item.count}</span> : null}
                </button>
              );
            })}
          </nav>
          <div className="mt-8 border-t border-border pt-6">
            <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Workspaces</p>
            <button onClick={() => changeRole("landlord")} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold ${role === "landlord" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><HousePlus size={17} /> Landlord portal</button>
            <button onClick={() => changeRole("admin")} className={`mt-1 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold ${role === "admin" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}><LayoutDashboard size={17} /> Admin review</button>
          </div>
          <div className="mt-auto rounded-2xl bg-primary p-4 text-primary-foreground">
            <div className="flex items-center gap-2 text-xs font-bold"><Sparkles size={15} /> HOUSE HUNTING, SIMPLIFIED</div>
            <p className="mt-2 text-sm leading-5 text-primary-foreground/85">See the place, check the details, then plan your visit.</p>
            <button onClick={() => setModal({ type: "request" })} className="mt-3 inline-flex items-center gap-1.5 text-xs font-bold">Post a house request <ArrowRight size={14} /></button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 border-b border-border/70 bg-background/90 backdrop-blur-xl">
            <div className="mx-auto flex h-[72px] max-w-[1390px] items-center justify-between gap-3 px-4 sm:px-7 xl:px-10">
              <div className="flex items-center gap-3 lg:hidden">
                <p className="font-display text-xl font-extrabold tracking-[-0.06em]">criblink<span className="text-primary">.</span></p>
              </div>
              <div className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex lg:ml-auto">
                <span className="rounded-full bg-emerald-soft px-3 py-1.5 text-xs font-semibold text-primary"><span className="mr-1.5 inline-block size-1.5 rounded-full bg-primary" />Embu, Kenya</span>
              </div>
              <div className="ml-auto flex items-center gap-2 sm:ml-0">
                <label className="sr-only" htmlFor="role-switcher">Switch workspace role</label>
                <select id="role-switcher" aria-label="Switch workspace role" value={role} onChange={(event) => changeRole(event.currentTarget.value as Role)} className="h-10 max-w-[148px] rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground shadow-xs outline-hidden focus:ring-2 focus:ring-ring sm:max-w-none sm:text-sm">
                  <option value="hunter">House hunter</option>
                  <option value="landlord">Landlord / caretaker</option>
                  <option value="admin">Admin moderation</option>
                </select>
                <button onClick={() => setModal({ type: "listing" })} className="hidden h-10 items-center gap-2 rounded-xl bg-sunburst px-4 text-sm font-bold text-foreground shadow-sm transition hover:brightness-95 sm:flex"><Plus size={17} /> List a home</button>
                <button aria-label="Open profile" onClick={() => showNotice("Demo profile: Joyline K. · House hunter")} className="grid size-10 place-items-center rounded-full bg-emerald-soft text-primary"><UserRound size={18} /></button>
              </div>
            </div>
          </header>

          <main className="mx-auto max-w-[1390px] px-4 pb-28 pt-7 sm:px-7 sm:pt-9 lg:pb-12 xl:px-10">
            {view === "discover" ? <DiscoverView filters={filters} setFilters={setFilters} showFilters={showFilters} setShowFilters={setShowFilters} listings={filteredListings} savedIds={savedIds} onSave={toggleSaved} onBook={(listing) => setModal({ type: "tour", listing })} onVideo={(listing) => setModal({ type: "video", listing })} onChat={(listing) => setModal({ type: "chat", listing })} onRequest={() => setModal({ type: "request" })} onClear={() => setFilters(defaultFilters)} /> : null}
            {view === "saved" ? <SavedView listings={savedListings} onSave={toggleSaved} onBook={(listing) => setModal({ type: "tour", listing })} onVideo={(listing) => setModal({ type: "video", listing })} onChat={(listing) => setModal({ type: "chat", listing })} /> : null}
            {view === "tours" ? <ToursView tours={tours} onBook={() => setView("discover")} onDispute={() => setModal({ type: "dispute" })} onMessage={() => setModal({ type: "chat" })} /> : null}
            {view === "requests" ? <RequestsView requests={requests} onPost={() => setModal({ type: "request" })} onChat={() => setModal({ type: "chat" })} /> : null}
            {view === "services" ? <ServicesView enquiries={serviceEnquiries} onOpen={(serviceId) => setModal({ type: "service", serviceId })} /> : null}
            {view === "landlord" ? <LandlordView listings={myListings} onAdd={() => setModal({ type: "listing" })} onToggle={updateAvailability} onChat={() => setModal({ type: "chat" })} onNotice={showNotice} /> : null}
            {view === "admin" ? <AdminView listings={marketListings} approvedIds={approvedIds} setApprovedIds={setApprovedIds} onNotice={showNotice} onDispute={() => setModal({ type: "dispute" })} /> : null}
          </main>
        </div>
      </div>

      <MobileNav view={view} onNavigate={setView} />
      {notice ? <div role="status" aria-live="polite" className="fixed bottom-24 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full bg-foreground px-4 py-3 text-sm font-medium text-background shadow-lg sm:bottom-7"><Check size={16} className="text-primary" />{notice}</div> : null}
      {modal ? <div className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/35 p-0 backdrop-blur-sm sm:items-center sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="modal-title" className={`relative max-h-[92vh] w-full overflow-y-auto rounded-t-[28px] bg-card p-5 shadow-2xl sm:max-w-[520px] sm:rounded-[28px] sm:p-7 ${modal.type === "video" ? "sm:max-w-3xl" : ""}`}>
          <button aria-label="Close dialog" onClick={() => setModal(null)} className="absolute right-4 top-4 z-10 grid size-9 place-items-center rounded-full bg-muted text-muted-foreground hover:bg-border"><X size={18} /></button>
          {modal.type === "tour" ? <>
            <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-sunburst-soft text-foreground"><CalendarDays size={21} /></div>
            <h2 id="modal-title" className="font-display text-2xl font-extrabold tracking-tight">Book a Crib Tour</h2>
            <p className="mt-1.5 pr-8 text-sm text-muted-foreground">{modal.listing.title} · {modal.listing.neighborhood}</p>
            <form onSubmit={handleTourRequest} className="mt-6 space-y-4">
              <label className="block text-sm font-semibold">Choose a date<input required name="date" type="date" className="mt-1.5 block h-11 w-full rounded-xl border border-border bg-background px-3 font-normal outline-hidden focus:ring-2 focus:ring-ring" /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-semibold">Time<select name="time" defaultValue="10:00 AM" className="mt-1.5 block h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal"><option>10:00 AM</option><option>12:30 PM</option><option>2:00 PM</option><option>4:30 PM</option></select></label>
                <label className="block text-sm font-semibold">Tour type<select name="tourType" defaultValue="Physical tour" className="mt-1.5 block h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal"><option>Physical tour</option><option>Live-video tour</option></select></label>
              </div>
              <div className="rounded-2xl border border-border bg-muted/50 p-4 text-sm"><div className="flex items-center justify-between"><span className="font-semibold">Viewing fee</span><span className="font-bold">{modal.listing.viewingFee ? `KES ${modal.listing.viewingFee.toLocaleString()}` : "No fee"}</span></div><p className="mt-1 text-xs leading-5 text-muted-foreground">{modal.listing.viewingFee ? "Demo only: requesting a tour does not charge you. Payment escrow is not connected." : "This lister has no viewing fee on this sample listing."}</p></div>
              <button type="submit" className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sunburst font-bold text-foreground hover:brightness-95">Request this tour <ArrowRight size={17} /></button>
            </form>
          </> : null}
          {modal.type === "video" ? <>
            <h2 id="modal-title" className="pr-10 font-display text-xl font-extrabold">Walkthrough · {modal.listing.title}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{modal.listing.neighborhood} · Sample video preview</p>
            <video className="mt-5 aspect-video w-full rounded-2xl bg-foreground object-cover" controls preload="none" poster={modal.listing.image} aria-label={`Sample walkthrough video for ${modal.listing.title}`}><source src={modal.listing.videoUrl} type="video/mp4" />Your browser does not support video playback.</video>
            <div className="mt-3 flex items-start gap-2 rounded-xl bg-sunburst-soft p-3 text-xs leading-5 text-foreground/80"><Video size={15} className="mt-0.5 shrink-0" />This is a stock demo clip to preview the player. Real listings should use their own verified walkthrough and uncropped photos.</div>
          </> : null}
          {modal.type === "request" ? <>
            <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-emerald-soft text-primary"><Search size={21} /></div>
            <h2 id="modal-title" className="font-display text-2xl font-extrabold tracking-tight">Tell landlords what you need</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">Your request can reach verified listers with a matching home.</p>
            <form onSubmit={handleRequestSubmit} className="mt-6 space-y-4">
              <div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold">Neighborhood<select name="neighborhood" defaultValue="Kangaru" className="mt-1.5 block h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal">{neighborhoods.map((place) => <option key={place.slug}>{place.name}</option>)}</select></label><label className="text-sm font-semibold">Home type<select name="houseType" defaultValue="Bedsitter" className="mt-1.5 block h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal"><option>Bedsitter</option><option>Single room</option><option>1 bedroom</option></select></label></div>
              <label className="block text-sm font-semibold">Monthly budget<input required name="budget" defaultValue="KES 5,500–7,000" className="mt-1.5 block h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
              <label className="block text-sm font-semibold">What matters most?<textarea name="details" rows={3} defaultValue="Reliable water, secure entrance, and a short walk to campus." className="mt-1.5 block w-full resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-normal" /></label>
              <button type="submit" className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sunburst font-bold text-foreground hover:brightness-95">Post my request <ArrowRight size={17} /></button>
            </form>
          </> : null}
          {modal.type === "listing" ? <>
            <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-sunburst-soft text-foreground"><HousePlus size={21} /></div>
            <h2 id="modal-title" className="font-display text-2xl font-extrabold tracking-tight">List a home</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">Add the details renters look for before they travel.</p>
            <form onSubmit={handleListingSubmit} className="mt-6 space-y-4">
              <label className="block text-sm font-semibold">Listing title<input required name="title" placeholder="e.g. Bright bedsitter near Kangaru Gate" className="mt-1.5 block h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
              <div className="grid grid-cols-2 gap-3"><label className="text-sm font-semibold">Neighborhood<select name="neighborhood" defaultValue="kangaru" className="mt-1.5 block h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal">{neighborhoods.map((place) => <option key={place.slug} value={place.slug}>{place.name}</option>)}</select></label><label className="text-sm font-semibold">Home type<select name="houseType" defaultValue="Bedsitter" className="mt-1.5 block h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal"><option>Bedsitter</option><option>Single room</option><option>1 bedroom</option></select></label></div>
              <label className="block text-sm font-semibold">Rent per month (KES)<input required name="rent" type="number" min="1" defaultValue="6500" className="mt-1.5 block h-11 w-full rounded-xl border border-border bg-background px-3 text-sm font-normal" /></label>
              <label className="block rounded-2xl border border-dashed border-border bg-muted/40 p-4 text-sm font-semibold">Walkthrough video <input name="video" type="file" accept="video/*" className="mt-2 block w-full text-xs font-normal text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-soft file:px-3 file:py-2 file:font-semibold file:text-primary" /><span className="mt-1 block text-xs font-normal text-muted-foreground">Selected media stays on this device in this demo.</span></label>
              <label className="block rounded-2xl border border-dashed border-border bg-muted/40 p-4 text-sm font-semibold">Uncropped photos <input name="photos" type="file" accept="image/*" className="mt-2 block w-full text-xs font-normal text-muted-foreground file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-soft file:px-3 file:py-2 file:font-semibold file:text-primary" /></label>
              <button type="submit" className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sunburst font-bold text-foreground hover:brightness-95">Save listing draft <Check size={17} /></button>
            </form>
          </> : null}
          {modal.type === "chat" ? <>
            <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-emerald-soft text-primary"><MessageCircle size={21} /></div>
            <h2 id="modal-title" className="font-display text-2xl font-extrabold tracking-tight">{modal.listing ? `Message ${modal.listing.landlord.split(" ")[0]}` : "Your CribLink chat"}</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">{modal.listing?.title || "A sample conversation with a local lister"}</p>
            <div className="mt-5 flex min-h-44 flex-col gap-2 rounded-2xl bg-muted/60 p-4">
              {messages.map((message, index) => <p key={`${index}-${message}`} className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-5 ${index % 2 === 0 ? "self-start bg-card" : "self-end bg-primary text-primary-foreground"}`}>{message}</p>)}
            </div>
            <form onSubmit={handleChatSubmit} className="mt-3 flex gap-2"><label className="sr-only" htmlFor="chat-message">Write a message</label><input id="chat-message" name="message" placeholder="Ask about water, security or a tour…" className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-sm" /><button aria-label="Send message" type="submit" className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground"><ArrowRight size={18} /></button></form>
            <a href={`https://wa.me/?text=${encodeURIComponent(`Hi, I'm interested in ${modal.listing?.title || "a home near University of Embu"} on CribLink Embu.`)}`} target="_blank" rel="noreferrer" className="mt-3 flex h-11 items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted"><MessageCircle size={16} /> Continue on WhatsApp</a>
          </> : null}
          {modal.type === "service" && selectedService ? <>
            <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-emerald-soft text-primary"><ServiceIcon icon={selectedService.icon} /></div>
            <h2 id="modal-title" className="font-display text-2xl font-extrabold tracking-tight">{selectedService.name}</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">{selectedService.category} · {selectedService.availability}</p>
            <p className="mt-5 rounded-2xl bg-muted/60 p-4 text-sm leading-6">{selectedService.detail} This directory entry is sample information.</p>
            <button onClick={() => handleServiceEnquiry(selectedService.id)} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-sunburst font-bold text-foreground">Request an introduction <ArrowRight size={17} /></button>
            <a href={`https://wa.me/?text=${encodeURIComponent(`Hi, I found ${selectedService.name} on CribLink Embu. Could you share your availability?`)}`} target="_blank" rel="noreferrer" className="mt-2 flex h-11 items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold hover:bg-muted"><MessageCircle size={16} /> Start on WhatsApp</a>
          </> : null}
          {modal.type === "dispute" ? <>
            <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-coral-soft text-coral"><ShieldCheck size={21} /></div>
            <h2 id="modal-title" className="font-display text-2xl font-extrabold tracking-tight">Viewing-fee escrow</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">Demo status path: Pending → Held in Escrow → Released After Tour or Disputed/Refunded.</p>
            <div className="mt-5 space-y-2">{escrowOptions.map((option, index) => <div key={option} className={`flex items-center gap-3 rounded-xl border p-3 text-sm ${index === 1 ? "border-primary/30 bg-emerald-soft font-semibold text-primary" : "border-border text-muted-foreground"}`}><span className="grid size-7 place-items-center rounded-full bg-card text-xs font-bold">{index + 1}</span>{option}{index === 1 ? <Check size={16} className="ml-auto" /> : null}</div>)}</div>
            <button onClick={() => { setModal(null); showNotice("Dispute recorded in this demo. No payment or refund was processed."); }} className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-coral/30 bg-coral-soft font-bold text-coral">Report a tour issue <ShieldCheck size={17} /></button>
          </> : null}
        </section>
      </div> : null}
    </div>
  );
}

function DiscoverView({ filters, setFilters, showFilters, setShowFilters, listings, savedIds, onSave, onBook, onVideo, onChat, onRequest, onClear }: {
  filters: MarketplaceFilters;
  setFilters: (next: MarketplaceFilters | ((current: MarketplaceFilters) => MarketplaceFilters)) => void;
  showFilters: boolean;
  setShowFilters: (show: boolean) => void;
  listings: Listing[];
  savedIds: string[];
  onSave: (id: string) => void;
  onBook: (listing: Listing) => void;
  onVideo: (listing: Listing) => void;
  onChat: (listing: Listing) => void;
  onRequest: () => void;
  onClear: () => void;
}) {
  return <>
    <div className="relative isolate overflow-hidden rounded-[28px] bg-primary px-6 py-7 text-primary-foreground sm:px-9 sm:py-9">
      <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-20 size-72 rounded-full border-[42px] border-primary-foreground/5" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-36 right-[23%] size-64 rounded-full border-[36px] border-primary-foreground/5" />
      <div className="relative max-w-[700px]">
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary-foreground/20 bg-primary-foreground/10 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.13em]"><Sparkles size={14} /> Your next home, closer</div>
        <h1 className="max-w-[640px] font-display text-3xl font-extrabold leading-[1.12] tracking-[-0.045em] sm:text-[42px]">A better way to find your place near UoEm.</h1>
        <p className="mt-3 max-w-[520px] text-sm leading-6 text-primary-foreground/80 sm:text-base">Real walkthroughs, clear utility details, and trusted local listers around Embu.</p>
        <button onClick={onRequest} className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-sunburst px-4 text-sm font-bold text-foreground shadow-sm hover:brightness-95"><Plus size={17} /> Post a house request</button>
      </div>
      <div className="absolute bottom-7 right-8 hidden rounded-2xl border border-primary-foreground/15 bg-primary-foreground/10 p-4 text-right backdrop-blur-sm md:block">
        <p className="font-display text-2xl font-extrabold">6<span className="ml-1 text-base">areas</span></p>
        <p className="mt-0.5 text-xs text-primary-foreground/75">around University of Embu</p>
      </div>
    </div>

    <section aria-label="Search rental homes" className="relative z-10 -mt-2 rounded-[24px] border border-border bg-card p-4 shadow-lg shadow-foreground/[0.04] sm:mx-5 sm:p-5">
      <div className="flex flex-col gap-3 md:flex-row">
        <label className="relative min-w-0 flex-1"><span className="sr-only">Search homes or neighborhoods</span><Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" /><input aria-label="Search homes or neighborhoods" value={filters.query} onChange={(event) => setFilters((current) => ({ ...current, query: event.currentTarget.value }))} placeholder="Try ‘bedsitter in Kangaru’" className="h-12 w-full rounded-xl border border-border bg-background pl-11 pr-4 text-sm outline-hidden placeholder:text-muted-foreground/75 focus:ring-2 focus:ring-ring" /></label>
        <label className="relative min-w-[170px]"><span className="sr-only">Neighborhood</span><MapPin size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-primary" /><select aria-label="Neighborhood" value={filters.neighborhood} onChange={(event) => setFilters((current) => ({ ...current, neighborhood: event.currentTarget.value }))} className="h-12 w-full appearance-none rounded-xl border border-border bg-background pl-10 pr-9 text-sm font-semibold outline-hidden focus:ring-2 focus:ring-ring"><option value="">All neighborhoods</option>{neighborhoods.map((place) => <option key={place.slug} value={place.slug}>{place.name}</option>)}</select><ChevronDown size={16} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" /></label>
        <button onClick={() => setShowFilters(!showFilters)} className={`flex h-12 items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition ${showFilters ? "border-primary/30 bg-emerald-soft text-primary" : "border-border bg-card hover:bg-muted"}`}><SlidersHorizontal size={17} /> Filters <span className="grid size-5 place-items-center rounded-full bg-muted text-[10px]">{Number(filters.type !== "any") + Number(filters.water) + Number(filters.wifi)}</span></button>
      </div>
      {showFilters ? <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-xs font-semibold text-muted-foreground">Home type<select aria-label="Home type" value={filters.type} onChange={(event) => setFilters((current) => ({ ...current, type: event.currentTarget.value as HouseType | "any" }))} className="mt-1.5 block h-10 w-full rounded-xl border border-border bg-background px-3 text-sm font-medium text-foreground"><option value="any">Any home type</option><option>Single room</option><option>Bedsitter</option><option>1 bedroom</option></select></label>
        <label className="text-xs font-semibold text-muted-foreground">Maximum rent · KES {filters.maxRent.toLocaleString()}<input aria-label="Maximum rent" type="range" min="3000" max="15000" step="500" value={filters.maxRent} onChange={(event) => setFilters((current) => ({ ...current, maxRent: Number(event.currentTarget.value) }))} className="mt-2 block h-5 w-full accent-primary" /><span className="flex justify-between text-[10px]"><span>3,000</span><span>15,000</span></span></label>
        <label className="text-xs font-semibold text-muted-foreground">Walking time to UoEm<select aria-label="Maximum walking time" value={filters.maxWalkingMinutes} onChange={(event) => setFilters((current) => ({ ...current, maxWalkingMinutes: Number(event.currentTarget.value) }))} className="mt-1.5 block h-10 w-full rounded-xl border border-border bg-background px-3 text-sm font-medium text-foreground"><option value="10">Up to 10 minutes</option><option value="15">Up to 15 minutes</option><option value="20">Up to 20 minutes</option><option value="30">Any walking distance</option></select></label>
        <div className="flex flex-wrap gap-2 self-end pb-1"><FilterChip label="Water" active={filters.water} onClick={() => setFilters((current) => ({ ...current, water: !current.water }))} icon={<Droplets size={14} />} /><FilterChip label="Wi-Fi ready" active={filters.wifi} onClick={() => setFilters((current) => ({ ...current, wifi: !current.wifi }))} icon={<Wifi size={14} />} /><button onClick={onClear} className="px-2 text-xs font-semibold text-muted-foreground underline decoration-border underline-offset-4">Clear</button></div>
      </div> : null}
    </section>

    <div className="mb-4 mt-8 flex flex-wrap items-end justify-between gap-3">
      <div><p className="text-xs font-bold uppercase tracking-[0.13em] text-primary">Curated around UoEm</p><h2 className="mt-1 font-display text-2xl font-extrabold tracking-[-0.035em] sm:text-[28px]">Homes to explore</h2><p className="mt-1 text-sm text-muted-foreground">{listings.length} {listings.length === 1 ? "home" : "homes"} matching your search · Monthly rent in KES</p></div>
      <div className="flex items-center gap-2 text-xs text-muted-foreground"><span className="hidden sm:inline">Showing homes with clear availability</span><span className="grid size-8 place-items-center rounded-full bg-emerald-soft text-primary"><ShieldCheck size={16} /></span></div>
    </div>
    {listings.length ? <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{listings.map((listing, index) => <ListingCard key={listing.id} listing={listing} saved={savedIds.includes(listing.id)} priority={index === 0} onSave={() => onSave(listing.id)} onBook={() => onBook(listing)} onVideo={() => onVideo(listing)} onChat={() => onChat(listing)} />)}</div> : <EmptyState title="No homes match those filters" body="Try widening the rent or walking-time range, or clear a filter to see more Embu homes." action="Clear all filters" onClick={onClear} />}

    <section className="mt-10 rounded-[24px] border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.13em] text-primary">Know the neighborhood</p><h2 className="mt-1 font-display text-xl font-extrabold tracking-tight">Explore Embu by area</h2></div><p className="max-w-sm text-xs leading-5 text-muted-foreground">Compare local homes, walking estimates and everyday conveniences.</p></div>
      <div className="mt-4 flex gap-2 overflow-x-auto pb-1">{neighborhoods.map((place) => <Link key={place.slug} to="/rentals/embu/$neighborhood" params={{ neighborhood: place.slug }} className="shrink-0 rounded-full border border-border bg-background px-4 py-2 text-xs font-semibold transition hover:border-primary/30 hover:bg-emerald-soft hover:text-primary">{place.name}<span className="ml-2 text-muted-foreground">→</span></Link>)}</div>
    </section>
  </>;
}

function ListingCard({ listing, saved, priority, onSave, onBook, onVideo, onChat }: { listing: Listing; saved: boolean; priority: boolean; onSave: () => void; onBook: () => void; onVideo: () => void; onChat: () => void }) {
  return <article className="group overflow-hidden rounded-[22px] border border-border bg-card shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-foreground/[0.06]">
    <div className="relative aspect-[1.48/1] overflow-hidden bg-muted">
      <img src={listing.image} alt={listing.imageAlt} width="960" height="650" fetchPriority={priority ? "high" : undefined} loading={priority ? undefined : "lazy"} className="size-full object-cover transition duration-500 group-hover:scale-[1.035]" />
      <div className="absolute inset-x-0 top-0 flex items-start justify-between p-3.5">
        <div className="flex flex-wrap gap-1.5"><span className="inline-flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide shadow-sm"><Video size={12} className="text-primary" /> Walkthrough</span>{listing.verified ? <span className="inline-flex items-center gap-1 rounded-full bg-card/95 px-2.5 py-1.5 text-[10px] font-bold shadow-sm"><BadgeCheck size={13} className="text-primary" /> Verified</span> : null}</div>
        <button aria-label={saved ? `Remove ${listing.title} from saved homes` : `Save ${listing.title}`} onClick={onSave} className={`grid size-9 place-items-center rounded-full shadow-sm transition ${saved ? "bg-coral-soft text-coral" : "bg-card/95 text-foreground hover:text-coral"}`}><Heart size={17} fill={saved ? "currentColor" : "none"} /></button>
      </div>
      <button onClick={onVideo} className="absolute bottom-3.5 left-3.5 inline-flex h-9 items-center gap-2 rounded-full bg-foreground/75 px-3.5 text-xs font-semibold text-background backdrop-blur transition hover:bg-foreground"><Play size={14} fill="currentColor" /> Play sample tour</button>
      {listing.status === "occupied" ? <span className="absolute bottom-3.5 right-3.5 rounded-full bg-coral px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-white">Taken</span> : null}
    </div>
    <div className="p-4 sm:p-[18px]">
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate font-display text-base font-bold tracking-tight">{listing.title}</p><p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin size={13} />{listing.neighborhood} <span className="mx-0.5">·</span> {listing.walkingMinutes} min to {listing.walkingGate}</p></div><span className="shrink-0 rounded-full bg-emerald-soft px-2.5 py-1 text-[10px] font-bold text-primary">{listing.type}</span></div>
      <div className="mt-4 flex items-end justify-between border-t border-border/80 pt-3.5"><p className="font-display text-xl font-extrabold tracking-tight">KES {listing.rent.toLocaleString()}<span className="ml-1 font-body text-[11px] font-medium text-muted-foreground">/ mo</span></p><span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${listing.status === "vacant" ? "text-primary" : "text-coral"}`}><span className={`size-1.5 rounded-full ${listing.status === "vacant" ? "bg-primary" : "bg-coral"}`} />{listing.status === "vacant" ? "Available" : "Occupied"}</span></div>
      <div className="mt-3 flex flex-wrap gap-1.5"><UtilityTag icon={<Droplets size={12} />} label={listing.waterSource} /><UtilityTag icon={<Wifi size={12} />} label={listing.wifiReady ? "Wi-Fi ready" : "Wi-Fi not listed"} muted={!listing.wifiReady} /><UtilityTag icon={<CircleDollarSign size={12} />} label={listing.tokenMeter ? "Token meter" : "Meter not listed"} muted={!listing.tokenMeter} /></div>
      <div className="mt-4 flex gap-2"><Link to="/rentals/embu/$neighborhood/$slug" params={{ neighborhood: listing.neighborhoodSlug, slug: listing.slug }} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary text-xs font-bold text-primary-foreground transition hover:brightness-95">View home <ArrowUpRight size={14} /></Link><button onClick={onChat} aria-label={`Message the lister for ${listing.title}`} className="grid size-10 shrink-0 place-items-center rounded-xl border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground"><MessageCircle size={16} /></button><button onClick={onBook} aria-label={`Book a tour for ${listing.title}`} disabled={listing.status === "occupied"} className="grid size-10 shrink-0 place-items-center rounded-xl bg-sunburst-soft text-foreground transition hover:brightness-95 disabled:cursor-not-allowed disabled:opacity-50"><CalendarDays size={16} /></button></div>
    </div>
  </article>;
}

function SavedView({ listings, onSave, onBook, onVideo, onChat }: { listings: Listing[]; onSave: (id: string) => void; onBook: (listing: Listing) => void; onVideo: (listing: Listing) => void; onChat: (listing: Listing) => void }) {
  return <><PageHeading eyebrow="Your shortlist" title="Saved homes" subtitle="Keep the homes you want to compare close at hand." />{listings.length ? <div className="mt-6 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{listings.map((listing, index) => <ListingCard key={listing.id} listing={listing} saved priority={index === 0} onSave={() => onSave(listing.id)} onBook={() => onBook(listing)} onVideo={() => onVideo(listing)} onChat={() => onChat(listing)} />)}</div> : <EmptyState title="No saved homes yet" body="Save a listing while you explore, and it will appear here." action="Explore homes" onClick={() => window.location.assign("/")} />}</>;
}

function ToursView({ tours, onBook, onDispute, onMessage }: { tours: Tour[]; onBook: () => void; onDispute: () => void; onMessage: () => void }) {
  return <><PageHeading eyebrow="Your visits" title="Crib Tours" subtitle="Plan a physical visit or meet the lister by live video." action={<button onClick={onBook} className="inline-flex h-10 items-center gap-2 rounded-xl bg-sunburst px-4 text-sm font-bold"><Plus size={16} /> Find a home</button>} />
    <div className="mt-6 grid gap-4 xl:grid-cols-[1.3fr_0.7fr]">
      <section className="space-y-3" aria-label="Scheduled tours">{tours.map((tour) => <article key={tour.id} className="rounded-[22px] border border-border bg-card p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><span className="rounded-full bg-emerald-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-primary">{tour.type}</span><h2 className="mt-3 font-display text-lg font-bold">{tour.listingTitle}</h2><p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground"><MapPin size={14} />{tour.neighborhood} <span>·</span> {tour.date} <span>·</span> {tour.time}</p></div><button onClick={onMessage} aria-label={`Message about ${tour.listingTitle}`} className="grid size-9 place-items-center rounded-xl border border-border text-muted-foreground hover:bg-muted"><MessageCircle size={16} /></button></div><div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4"><EscrowPill status={tour.escrow} /><span className="text-xs text-muted-foreground">{tour.fee ? `KES ${tour.fee.toLocaleString()} viewing fee · demo` : "No viewing fee"}</span></div>{tour.escrow === "Held in Escrow" ? <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-soft/70 px-3 py-2.5"><p className="text-xs font-medium text-primary">Release after your tour, or report a problem.</p><button onClick={onDispute} className="text-xs font-bold text-primary underline underline-offset-4">View escrow status</button></div> : null}</article>)}</section>
      <aside className="h-fit rounded-[22px] border border-border bg-card p-5"><div className="flex items-center gap-2"><Wallet size={17} className="text-primary" /><h2 className="font-display font-bold">Viewing-fee safety</h2></div><p className="mt-2 text-sm leading-6 text-muted-foreground">When a lister charges a fee, the intended flow holds it until after the tour. This preview shows the status path only; no payment is connected.</p><div className="mt-4 space-y-2">{escrowOptions.map((item, index) => <div key={item} className={`flex items-center gap-2 text-xs ${index === 1 ? "font-bold text-primary" : "text-muted-foreground"}`}><span className={`grid size-5 place-items-center rounded-full text-[10px] ${index === 1 ? "bg-emerald-soft" : "bg-muted"}`}>{index + 1}</span>{item}</div>)}</div><button onClick={onDispute} className="mt-5 w-full rounded-xl border border-border py-2.5 text-xs font-bold hover:bg-muted">See status details</button></aside>
    </div>
  </>;
}

function RequestsView({ requests, onPost, onChat }: { requests: HousingRequest[]; onPost: () => void; onChat: () => void }) {
  return <><PageHeading eyebrow="Reverse marketplace" title="Your house requests" subtitle="Describe the place you need. Local listers can bring the right home to you." action={<button onClick={onPost} className="inline-flex h-10 items-center gap-2 rounded-xl bg-sunburst px-4 text-sm font-bold"><Plus size={16} /> Post a request</button>} />
    <div className="mt-6 grid gap-4 lg:grid-cols-2">{requests.map((request, index) => <article key={request.id} className="rounded-[22px] border border-border bg-card p-5"><div className="flex items-start justify-between gap-3"><span className="rounded-full bg-emerald-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-primary">{index === 0 ? "Matching listers" : "Open request"}</span><button aria-label={`More options for ${request.title}`} onClick={() => onChat()} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted"><MoreHorizontal size={18} /></button></div><h2 className="mt-3 font-display text-xl font-bold">{request.title}</h2><p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><MapPin size={13} />{request.neighborhood}</p><p className="mt-4 text-sm leading-6 text-muted-foreground">{request.details}</p><div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4"><span className="font-display text-base font-extrabold">{request.budget}<span className="ml-1 font-body text-xs font-normal text-muted-foreground">/ month</span></span><span className="rounded-full bg-sunburst-soft px-3 py-1.5 text-xs font-bold">{request.offers} {request.offers === 1 ? "offer" : "offers"}</span></div><button onClick={onChat} className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold hover:bg-muted"><MessageCircle size={16} /> View lister offers</button></article>)}</div>
  </>;
}

function ServicesView({ enquiries, onOpen }: { enquiries: string[]; onOpen: (serviceId: string) => void }) {
  return <><PageHeading eyebrow="Settling in, made easier" title="Move-in services" subtitle="Find practical local help for the first day and every day after." />
    <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{moveInServices.map((service) => <article key={service.id} className="rounded-[22px] border border-border bg-card p-5"><div className="flex size-11 items-center justify-center rounded-2xl bg-emerald-soft text-primary"><ServiceIcon icon={service.icon} /></div><p className="mt-4 text-[10px] font-bold uppercase tracking-[0.13em] text-primary">{service.category}</p><h2 className="mt-1 font-display text-lg font-bold">{service.name}</h2><p className="mt-2 min-h-[48px] text-sm leading-6 text-muted-foreground">{service.detail}</p><p className="mt-3 text-xs font-semibold text-foreground/70">{service.availability}</p><button onClick={() => onOpen(service.id)} className="mt-4 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-sunburst-soft text-xs font-bold text-foreground hover:brightness-95">{enquiries.includes(service.id) ? "Enquiry started" : "View & enquire"}<ArrowRight size={14} /></button></article>)}</div>
    <p className="mt-5 rounded-2xl border border-dashed border-border bg-card p-4 text-xs leading-5 text-muted-foreground">Service names and details here are examples for the demo. Confirm provider availability and rates directly before booking.</p>
  </>;
}

function LandlordView({ listings, onAdd, onToggle, onChat, onNotice }: { listings: Listing[]; onAdd: () => void; onToggle: (id: string, status: ListingStatus) => void; onChat: () => void; onNotice: (message: string) => void }) {
  const vacantCount = listings.filter((listing) => listing.status === "vacant").length;
  return <><PageHeading eyebrow="Landlord / caretaker" title="Your homes at a glance" subtitle="Keep availability current and help good renters find a place." action={<button onClick={onAdd} className="inline-flex h-10 items-center gap-2 rounded-xl bg-sunburst px-4 text-sm font-bold"><Plus size={16} /> Add listing</button>} />
    <div className="mt-6 grid gap-3 sm:grid-cols-3"><StatCard label="Your listings" value={String(listings.length).padStart(2, "0")} note="Across Embu" icon={<Home size={18} />} /><StatCard label="Marked vacant" value={String(vacantCount).padStart(2, "0")} note="Visible to house hunters" icon={<Check size={18} />} positive /><StatCard label="New leads" value="04" note="2 request matches · 2 tour asks" icon={<MessageCircle size={18} />} /></div>
    <div className="mt-6 flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-xl font-extrabold">Your listings</h2><p className="mt-1 text-sm text-muted-foreground">Toggle each home as soon as availability changes.</p></div><button onClick={() => onNotice("Listing insights are sample counts in this demo.")} className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">View insights <ArrowUpRight size={14} /></button></div>
    <div className="mt-4 space-y-3">{listings.map((listing) => <article key={listing.id} className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3 rounded-[20px] border border-border bg-card p-3 sm:grid-cols-[88px_minmax(0,1fr)_auto] sm:gap-4 sm:p-4"><img src={listing.image} alt={listing.imageAlt} width="176" height="120" loading="lazy" className="row-span-2 aspect-[1.3/1] size-full rounded-xl object-cover sm:row-span-1" /><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-display text-sm font-bold">{listing.title}</h3>{listing.verified ? <BadgeCheck size={14} className="shrink-0 text-primary" /> : <span className="rounded-full bg-sunburst-soft px-2 py-0.5 text-[9px] font-bold">Review pending</span>}</div><p className="mt-1 truncate text-xs text-muted-foreground">{listing.neighborhood} · KES {listing.rent.toLocaleString()} / mo · {listing.walkingMinutes} min to UoEm</p><span className={`mt-1.5 inline-flex items-center gap-1 text-[10px] font-bold ${listing.status === "vacant" ? "text-primary" : "text-coral"}`}><span className={`size-1.5 rounded-full ${listing.status === "vacant" ? "bg-primary" : "bg-coral"}`} />{listing.status === "vacant" ? "Marked vacant" : "Taken / occupied"}</span></div><div className="col-span-2 flex items-center justify-between gap-2 sm:col-span-1 sm:justify-end"><button onClick={onChat} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold hover:bg-muted"><MessageCircle size={14} /> Leads</button><button onClick={() => onToggle(listing.id, listing.status === "vacant" ? "occupied" : "vacant")} className={`h-9 rounded-lg px-3 text-xs font-bold ${listing.status === "vacant" ? "bg-coral-soft text-coral" : "bg-emerald-soft text-primary"}`}>{listing.status === "vacant" ? "Mark taken" : "Mark vacant"}</button></div></article>)}</div>
    <section className="mt-6 rounded-[22px] border border-border bg-card p-5"><div className="flex items-center gap-2"><UsersRound size={17} className="text-primary" /><h2 className="font-display font-bold">Requests matching your homes</h2></div><div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-muted/55 p-4"><div><p className="text-sm font-semibold">Bedsitter wanted in Kangaru · up to KES 7,000</p><p className="mt-1 text-xs text-muted-foreground">Reliable water · move-in before next semester · 3 offers so far</p></div><button onClick={onChat} className="rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-foreground">Respond to request</button></div></section>
  </>;
}

function AdminView({ listings, approvedIds, setApprovedIds, onNotice, onDispute }: { listings: Listing[]; approvedIds: string[]; setApprovedIds: (update: (current: string[]) => string[]) => void; onNotice: (message: string) => void; onDispute: () => void }) {
  const pending = listings.filter((listing) => !approvedIds.includes(listing.id));
  return <><PageHeading eyebrow="Admin moderation" title="Trust starts with the details" subtitle="Review listers, availability reports and tour concerns around UoEm." />
    <div className="mt-6 grid gap-3 sm:grid-cols-3"><StatCard label="Listers to verify" value={String(Math.max(2, pending.length)).padStart(2, "0")} note="Identity / ownership checks" icon={<ShieldCheck size={18} />} /><StatCard label="Reported homes" value="03" note="Needs a closer look" icon={<Filter size={18} />} /><StatCard label="Searches this week" value="1,248" note="Kangaru leads · sample analytics" icon={<ArrowUpRight size={18} />} positive /></div>
    <div className="mt-7 grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
      <section className="rounded-[22px] border border-border bg-card p-5"><div className="flex items-center justify-between gap-2"><div><h2 className="font-display text-lg font-bold">Listing review queue</h2><p className="mt-1 text-xs text-muted-foreground">Check trust signals before a home goes live.</p></div><span className="rounded-full bg-sunburst-soft px-2.5 py-1 text-xs font-bold">{pending.length + 2} to review</span></div><div className="mt-4 space-y-3">{[...pending, ...listings.filter((listing) => !listing.verified).slice(0, 1)].slice(0, 3).map((listing) => <article key={listing.id} className="flex items-start gap-3 rounded-2xl border border-border p-3"><img src={listing.image} alt="" width="88" height="72" loading="lazy" className="size-[68px] shrink-0 rounded-xl object-cover" /><div className="min-w-0 flex-1"><h3 className="truncate text-sm font-bold">{listing.title}</h3><p className="mt-1 truncate text-xs text-muted-foreground">{listing.landlord} · {listing.neighborhood} · KES {listing.rent.toLocaleString()}</p><div className="mt-2 flex flex-wrap gap-1.5"><span className="rounded-full bg-muted px-2 py-1 text-[9px] font-semibold">Identity pending</span><span className="rounded-full bg-muted px-2 py-1 text-[9px] font-semibold">Walkthrough check</span></div></div><button onClick={() => { setApprovedIds((current) => [...new Set([...current, listing.id])]); onNotice(`${listing.landlord} marked verified in this demo.`); }} className="shrink-0 rounded-lg bg-primary px-3 py-2 text-[10px] font-bold text-primary-foreground">Verify</button></article>)}</div></section>
      <div className="space-y-5"><section className="rounded-[22px] border border-border bg-card p-5"><div className="flex items-center justify-between"><div><h2 className="font-display text-lg font-bold">Popular search areas</h2><p className="mt-1 text-xs text-muted-foreground">Sample interest over the last 7 days</p></div><button onClick={() => onNotice("These neighborhood counts are illustrative sample analytics.")} aria-label="More analytics information" className="grid size-8 place-items-center rounded-full hover:bg-muted"><MoreHorizontal size={18} /></button></div><div className="mt-5 space-y-4">{[{ name: "Kangaru", width: "88%", total: "428" }, { name: "Bagik", width: "68%", total: "316" }, { name: "Njukiri", width: "54%", total: "241" }, { name: "Kamiu", width: "37%", total: "168" }].map((area) => <div key={area.name}><div className="mb-1.5 flex justify-between text-xs"><span className="font-semibold">{area.name}</span><span className="text-muted-foreground">{area.total} searches</span></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div style={{ width: area.width }} className="h-full rounded-full bg-primary" /></div></div>)}</div></section><section className="rounded-[22px] border border-coral/15 bg-coral-soft p-5"><div className="flex items-start gap-3"><div className="grid size-9 shrink-0 place-items-center rounded-xl bg-card text-coral"><ShieldCheck size={17} /></div><div className="min-w-0 flex-1"><h2 className="font-display font-bold">Tour fee dispute</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">A house hunter reported a no-show after a sample viewing-fee hold.</p></div></div><button onClick={onDispute} className="mt-4 w-full rounded-xl border border-coral/20 bg-card py-2.5 text-xs font-bold text-coral hover:bg-coral-soft">Review dispute & escrow path</button></section></div>
    </div>
  </>;
}

function MobileNav({ view, onNavigate }: { view: AppView; onNavigate: (view: AppView) => void }) {
  const links = [{ id: "discover" as const, label: "Explore", icon: Home }, { id: "saved" as const, label: "Saved", icon: Heart }, { id: "tours" as const, label: "Tours", icon: CalendarDays }, { id: "services" as const, label: "Services", icon: Wrench }];
  return <nav aria-label="Mobile navigation" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-border bg-card/95 px-2 pb-[max(env(safe-area-inset-bottom),0.4rem)] pt-2 backdrop-blur-xl lg:hidden">{links.map((link) => { const Icon = link.icon; return <button key={link.id} onClick={() => onNavigate(link.id)} className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[10px] font-semibold ${view === link.id ? "text-primary" : "text-muted-foreground"}`}><Icon size={18} strokeWidth={view === link.id ? 2.4 : 1.8} />{link.label}</button>; })}</nav>;
}

function PageHeading({ eyebrow, title, subtitle, action }: { eyebrow: string; title: string; subtitle: string; action?: ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[0.13em] text-primary">{eyebrow}</p><h1 className="mt-1 font-display text-3xl font-extrabold tracking-[-0.045em]">{title}</h1><p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{subtitle}</p></div>{action}</div>;
}

function StatCard({ label, value, note, icon, positive }: { label: string; value: string; note: string; icon: ReactNode; positive?: boolean }) {
  return <article className="rounded-[20px] border border-border bg-card p-4 sm:p-5"><div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold text-muted-foreground">{label}</p><span className={`grid size-8 place-items-center rounded-xl ${positive ? "bg-emerald-soft text-primary" : "bg-muted text-muted-foreground"}`}>{icon}</span></div><p className="mt-3 font-display text-3xl font-extrabold tracking-tight">{value}</p><p className="mt-1 text-[11px] text-muted-foreground">{note}</p></article>;
}

function EmptyState({ title, body, action, onClick }: { title: string; body: string; action: string; onClick: () => void }) {
  return <div className="mt-6 rounded-[24px] border border-dashed border-border bg-card px-5 py-12 text-center"><div className="mx-auto grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground"><Search size={20} /></div><h2 className="mt-4 font-display text-lg font-bold">{title}</h2><p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">{body}</p><button onClick={onClick} className="mt-5 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground">{action}</button></div>;
}

function UtilityTag({ icon, label, muted }: { icon: ReactNode; label: string; muted?: boolean }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-semibold ${muted ? "bg-muted text-muted-foreground" : "bg-emerald-soft text-primary"}`}>{icon}{label}</span>;
}

function FilterChip({ label, active, onClick, icon }: { label: string; active: boolean; onClick: () => void; icon: ReactNode }) {
  return <button onClick={onClick} aria-pressed={active} className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${active ? "border-primary/30 bg-emerald-soft text-primary" : "border-border bg-card text-muted-foreground hover:bg-muted"}`}>{icon}{label}{active ? <Check size={12} /> : null}</button>;
}

function EscrowPill({ status }: { status: string }) {
  const active = status === "Held in Escrow";
  return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[10px] font-bold ${active ? "bg-emerald-soft text-primary" : "bg-muted text-muted-foreground"}`}><span className={`size-1.5 rounded-full ${active ? "bg-primary" : "bg-muted-foreground"}`} />{status}</span>;
}

function ServiceIcon({ icon }: { icon: "movers" | "cleaning" | "gas" | "wifi" }) {
  if (icon === "wifi") return <Wifi size={20} />;
  if (icon === "gas") return <Droplets size={20} />;
  if (icon === "cleaning") return <Sparkles size={20} />;
  return <ArrowDownRight size={20} />;
}