import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import {
  CalendarDays,
  Eye,
  Home,
  ImagePlus,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Users,
} from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { z } from "zod";

import {
  EmptyState,
  ErrorState,
  LoadingCards,
  NativeSelect,
  PageHeading,
  SectionTitle,
  StatTile,
  textLinkClass,
} from "@/components/common";
import { FinancePanel } from "@/components/dashboard/finance-panel";
import { ToursList } from "@/components/dashboard/tours-list";
import { CaretakerManager } from "@/components/landlord/caretaker-manager";
import { MediaManagerDialog } from "@/components/landlord/media-manager-dialog";
import { PropertyFormDialog } from "@/components/landlord/property-form-dialog";
import { MediaImage } from "@/components/listings/listing-card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { isUpcomingTour, landlordOverviewQuery } from "@/lib/dashboard-queries";
import {
  canOpenLandlordSection,
  LANDLORD_SECTIONS,
  type LandlordSection,
} from "@/lib/dashboard-sections";
import {
  HOUSE_TYPE_LABELS,
  type HousingRequestView,
  type LandlordOverview,
  type ManagedProperty,
} from "@/lib/domain";
import {
  firstName,
  formatDate,
  formatKes,
  formatPhone,
  formatRent,
  whatsappUrl,
} from "@/lib/format";
import { privateHead } from "@/lib/head";
import { useCaretakers } from "@/lib/use-caretakers";
import { neighborhoodName } from "@/lib/neighborhoods";
import { dashboardPath } from "@/lib/session";

export const Route = createFileRoute("/dashboard/landlord")({
  validateSearch: z.object({ tab: z.enum(LANDLORD_SECTIONS).optional().catch(undefined) }),
  beforeLoad: ({ context }) => {
    if (context.user.role !== "landlord" && context.user.role !== "caretaker") {
      throw redirect({ to: dashboardPath(context.user.role) });
    }
  },
  head: () => privateHead("Landlord dashboard"),
  component: LandlordDashboard,
});

function sectionHeading(
  section: Exclude<LandlordSection, "overview">,
  isLandlord: boolean,
): { title: string; body: string } {
  switch (section) {
    case "listings":
      return isLandlord
        ? {
            title: "Listings",
            body: "Edit details, manage photos and videos, and mark each home vacant or taken.",
          }
        : { title: "Assigned homes", body: "Homes your landlord has assigned to you." };
    case "tours":
      return { title: "Crib Tours", body: "Tours house hunters have booked on your homes." };
    case "leads":
      return { title: "Leads", body: "House hunters who asked about your homes." };
    case "requests":
      return {
        title: "House requests",
        body: "Open requests for the areas and home types you list. Reply with a home that fits.",
      };
    case "caretakers":
      return { title: "Caretakers", body: "Add caretakers and choose what each one can do." };
    case "money":
      return {
        title: "Money & payouts",
        body: "Viewing fees held, released and refunded through M-Pesa escrow.",
      };
  }
}

function LandlordDashboard() {
  const { user } = Route.useRouteContext();
  const { tab = "overview" } = Route.useSearch();
  const queryClient = useQueryClient();
  const isLandlord = user.role === "landlord";
  const canHost = isLandlord || user.canHostTours;
  const canToggle = isLandlord || user.canUpdateVacancy;
  const section = canOpenLandlordSection(isLandlord, tab) ? tab : "overview";

  const query = useQuery(landlordOverviewQuery);
  const caretakers = useCaretakers(isLandlord);
  const refresh = () =>
    void queryClient.invalidateQueries({ queryKey: landlordOverviewQuery.queryKey });

  const [form, setForm] = useState<{ open: boolean; propertyId?: string | undefined }>({
    open: false,
  });
  const [mediaFor, setMediaFor] = useState<string | null>(null);
  const properties = query.data?.properties ?? [];

  const listProperty = isLandlord ? (
    <Button variant="cta" onClick={() => setForm({ open: true })}>
      <Plus /> List property
    </Button>
  ) : undefined;
  const heading =
    section === "overview"
      ? {
          title: `Hi ${firstName(user.fullName)}`,
          body: isLandlord
            ? user.isVerified
              ? "Your listings publish instantly with a verified badge."
              : "New listings are reviewed by an admin before going live. Verification adds a trust badge."
            : "Homes your landlord has assigned to you.",
        }
      : sectionHeading(section, isLandlord);

  function renderSection(data: LandlordOverview): ReactNode {
    switch (section) {
      case "overview":
        return (
          <Overview data={data} isLandlord={isLandlord} canHost={canHost} onChanged={refresh} />
        );
      case "listings":
        return properties.length ? (
          <div className="space-y-3">
            {properties.map((p) => (
              <PropertyRow
                key={p.id}
                property={p}
                isLandlord={isLandlord}
                canToggle={canToggle}
                onEdit={() => setForm({ open: true, propertyId: p.id })}
                onMedia={() => setMediaFor(p.id)}
                onChanged={refresh}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title={isLandlord ? "No listings yet" : "No homes assigned yet"}
            body={
              isLandlord
                ? "List your first property with photos and a walkthrough video."
                : "Ask your landlord to assign homes to you."
            }
            action={listProperty}
          />
        );
      case "tours":
        return (
          <div className="space-y-3">
            {!canHost ? (
              <p className="rounded-lg bg-muted p-3 text-sm">
                Your landlord hasn't allowed you to confirm or host tours.
              </p>
            ) : null}
            <ToursList tours={data.tours} viewer="host" canHost={canHost} onChanged={refresh} />
          </div>
        );
      case "leads":
        return data.leads.length ? (
          <ul className="space-y-3">
            {data.leads.map((lead) => (
              <LeadCard key={lead.id} lead={lead} />
            ))}
          </ul>
        ) : (
          <EmptyState
            title="No leads yet"
            body="Messages from house hunters about your homes appear here."
          />
        );
      case "requests":
        return (
          <div className="space-y-3">
            {data.matchingRequests.length ? (
              data.matchingRequests.map((request) => (
                <RespondCard key={request.id} request={request} properties={properties} />
              ))
            ) : (
              <EmptyState
                title="No matching requests"
                body="Requests for the areas and home types you list will appear here."
              />
            )}
            <Link to="/requests" className={textLinkClass}>
              See every open request
            </Link>
          </div>
        );
      case "caretakers":
        return <CaretakerManager properties={properties} onChanged={refresh} />;
      case "money":
        return <FinancePanel />;
    }
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title={heading.title}
        description={heading.body}
        action={section === "overview" || section === "listings" ? listProperty : undefined}
      />

      {query.isPending ? (
        section === "overview" ? (
          <LoadingCards count={5} className="grid-cols-2 sm:grid-cols-3 xl:grid-cols-5" />
        ) : (
          <LoadingCards count={3} className="lg:grid-cols-1" />
        )
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        renderSection(query.data)
      )}

      {isLandlord ? (
        <PropertyFormDialog
          key={form.propertyId ?? "new"}
          open={form.open}
          onOpenChange={(open) => setForm((current) => ({ ...current, open }))}
          property={properties.find((p) => p.id === form.propertyId)}
          caretakers={caretakers.data ?? []}
          onSaved={(propertyId) => {
            refresh();
            if (!form.propertyId) setMediaFor(propertyId);
          }}
        />
      ) : null}
      <MediaManagerDialog
        property={properties.find((p) => p.id === mediaFor)}
        open={mediaFor !== null}
        onOpenChange={(open) => !open && setMediaFor(null)}
        onChanged={refresh}
      />
    </div>
  );
}

function Overview({
  data,
  isLandlord,
  canHost,
  onChanged,
}: {
  data: LandlordOverview;
  isLandlord: boolean;
  canHost: boolean;
  onChanged: () => void;
}) {
  const upcoming = data.tours.filter((tour) => isUpcomingTour(tour));
  return (
    <>
      <div className="grid grid-cols-2 gap-3 max-sm:[&>:last-child:nth-child(odd)]:col-span-2 sm:grid-cols-3 xl:grid-cols-5">
        <StatTile
          label={isLandlord ? "Listings" : "Assigned homes"}
          value={String(data.kpis.listings)}
          icon={Home}
        />
        <StatTile label="Vacant now" value={String(data.kpis.vacant)} icon={Home} />
        <StatTile
          label="Upcoming tours"
          value={String(data.kpis.upcomingTours)}
          icon={CalendarDays}
        />
        <StatTile
          label="Leads, last 30 days"
          value={String(data.kpis.leads30d)}
          icon={MessageCircle}
        />
        <StatTile
          label="Listing views"
          value={data.kpis.views.toLocaleString("en-KE")}
          icon={Eye}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <section className="min-w-0 space-y-3">
          <SectionTitle
            title="Upcoming tours"
            action={
              <Link to="/dashboard/landlord" search={{ tab: "tours" }} className={textLinkClass}>
                All tours
              </Link>
            }
          />
          {upcoming.length ? (
            <ToursList
              tours={upcoming.slice(0, 3)}
              viewer="host"
              canHost={canHost}
              onChanged={onChanged}
            />
          ) : (
            <EmptyState
              title="No upcoming tours"
              body="When a house hunter books a Crib Tour on one of your homes, it appears here."
            />
          )}
        </section>

        <section className="min-w-0 space-y-3">
          <SectionTitle
            title="Latest leads"
            action={
              <Link to="/dashboard/landlord" search={{ tab: "leads" }} className={textLinkClass}>
                All leads
              </Link>
            }
          />
          {data.leads.length ? (
            <ul className="space-y-3">
              {data.leads.slice(0, 3).map((lead) => (
                <LeadCard key={lead.id} lead={lead} />
              ))}
            </ul>
          ) : (
            <EmptyState
              title="No leads yet"
              body="Messages from house hunters about your homes appear here."
            />
          )}
        </section>
      </div>
    </>
  );
}

function LeadCard({ lead }: { lead: LandlordOverview["leads"][number] }) {
  return (
    <li className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">
            {lead.name}{" "}
            <span className="text-xs font-normal text-muted-foreground">
              · {lead.propertyTitle}
            </span>
          </p>
          <p className="text-xs text-muted-foreground">
            {formatDate(lead.createdAt)} · via{" "}
            {lead.channel === "whatsapp" ? "WhatsApp" : "CribLink"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline">
            <a href={`tel:+${lead.phone}`}>
              <Phone /> {formatPhone(lead.phone)}
            </a>
          </Button>
          <Button asChild size="sm">
            <a
              href={whatsappUrl(
                lead.phone,
                `Hi ${firstName(lead.name)}, thanks for asking about ${lead.propertyTitle}.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle /> Reply
            </a>
          </Button>
        </div>
      </div>
      {lead.message ? <p className="mt-2 text-sm">“{lead.message}”</p> : null}
    </li>
  );
}

const MODERATION_NOTE = {
  pending: { label: "Awaiting admin review", className: "bg-sunburst-soft text-foreground" },
  suspended: { label: "Suspended by admin", className: "bg-muted text-muted-foreground" },
} as const;

function PropertyRow({
  property: p,
  isLandlord,
  canToggle,
  onEdit,
  onMedia,
  onChanged,
}: {
  property: ManagedProperty;
  isLandlord: boolean;
  canToggle: boolean;
  onEdit: () => void;
  onMedia: () => void;
  onChanged: () => void;
}) {
  const [saving, setSaving] = useState(false);

  async function setVacant(vacant: boolean) {
    setSaving(true);
    try {
      const result = await apiFetch<{ cancelledTours: number }>(`/api/properties/${p.id}/status`, {
        method: "PATCH",
        json: { status: vacant ? "vacant" : "taken" },
      });
      toast.success(
        vacant
          ? "Marked vacant — house hunters can book tours again."
          : result.cancelledTours
            ? `Marked taken. ${result.cancelledTours} upcoming tour(s) cancelled and any held fees refunded.`
            : "Marked taken. House hunters will see it right away.",
      );
      onChanged();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const note = p.moderationStatus === "approved" ? null : MODERATION_NOTE[p.moderationStatus];
  return (
    <article className="grid grid-cols-[5.5rem_1fr] gap-3 rounded-2xl border border-border bg-card p-3 sm:grid-cols-[8rem_1fr_auto] sm:items-center sm:gap-4">
      <MediaImage media={p.cover} fallbackAlt={p.title} className="rounded-xl" />
      <div className="min-w-0">
        <h3 className="truncate font-display font-bold">{p.title}</h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {neighborhoodName(p.neighborhood)} · {HOUSE_TYPE_LABELS[p.houseType]} ·{" "}
          {formatRent(p.rentKes)}
          {p.viewingFeeKes ? ` · ${formatKes(p.viewingFeeKes)} viewing fee` : ""}
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Eye aria-hidden className="size-3" /> {p.viewsCount} views
          </span>
          <span className="inline-flex items-center gap-1">
            <ImagePlus aria-hidden className="size-3" /> {p.media.length} photos/videos
          </span>
          {isLandlord ? (
            <span className="inline-flex items-center gap-1">
              <Users aria-hidden className="size-3" /> {p.caretakerName ?? "No caretaker"}
            </span>
          ) : null}
        </p>
        {note ? (
          <span
            className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${note.className}`}
          >
            {note.label}
          </span>
        ) : null}
      </div>
      <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-span-1 sm:justify-end">
        <label className="flex items-center gap-2 text-sm font-semibold">
          <Switch
            checked={p.status === "vacant"}
            disabled={!canToggle || saving}
            onCheckedChange={(v) => void setVacant(v)}
          />
          {p.status === "vacant" ? "Vacant" : "Taken"}
        </label>
        {isLandlord ? (
          <>
            <Button size="sm" variant="outline" onClick={onEdit}>
              <Pencil /> Edit
            </Button>
            <Button size="sm" variant="outline" onClick={onMedia}>
              <ImagePlus /> Media
            </Button>
          </>
        ) : null}
        {p.moderationStatus === "approved" ? (
          <Button asChild size="sm" variant="ghost">
            <Link
              to="/rentals/embu/$neighborhood/$slug"
              params={{ neighborhood: p.neighborhood, slug: p.slug }}
            >
              View
            </Link>
          </Button>
        ) : null}
      </div>
    </article>
  );
}

function RespondCard({
  request,
  properties,
}: {
  request: HousingRequestView;
  properties: ManagedProperty[];
}) {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const matching = properties.filter(
    (p) =>
      p.moderationStatus === "approved" &&
      p.neighborhood === request.neighborhood &&
      p.status === "vacant",
  );

  async function respond(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSending(true);
    try {
      await apiFetch(`/api/requests/${request.id}/responses`, {
        json: { propertyId: form.get("propertyId") || null, message: form.get("message") },
      });
      toast.success(`Response sent to ${request.tenantFirstName}.`);
      setSent(true);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSending(false);
    }
  }

  return (
    <article className="rounded-2xl border border-border bg-card p-5">
      <h3 className="font-display text-lg font-bold">
        {request.tenantFirstName} wants a {HOUSE_TYPE_LABELS[request.houseType].toLowerCase()} in{" "}
        {neighborhoodName(request.neighborhood)}
      </h3>
      <p className="text-xs text-muted-foreground">
        Up to {formatKes(request.maxBudgetKes)}/mo · posted {formatDate(request.createdAt)} ·{" "}
        {request.responseCount} responses so far
      </p>
      {request.requirements ? <p className="mt-2 text-sm">“{request.requirements}”</p> : null}
      {sent ? (
        <p className="mt-3 text-sm font-semibold text-primary-strong">
          Response sent. They'll see it in their dashboard.
        </p>
      ) : (
        <form
          onSubmit={respond}
          className="mt-3 grid gap-2 sm:grid-cols-[14rem_1fr_auto] sm:items-start"
        >
          <label className="text-xs font-semibold text-muted-foreground">
            <span className="sr-only">Listing to suggest</span>
            <NativeSelect name="propertyId" defaultValue={matching[0]?.id ?? ""}>
              <option value="">No specific listing</option>
              {matching.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} · {formatRent(p.rentKes)}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label>
            <span className="sr-only">Message</span>
            <Textarea
              name="message"
              rows={2}
              required
              minLength={2}
              maxLength={1000}
              defaultValue="Hi! I have a home that matches what you need — book a Crib Tour anytime."
            />
          </label>
          <Button type="submit" disabled={sending}>
            Respond
          </Button>
        </form>
      )}
    </article>
  );
}
