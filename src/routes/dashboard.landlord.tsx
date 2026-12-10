import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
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
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import {
  EmptyState,
  ErrorState,
  LoadingCards,
  NativeSelect,
  PageHeading,
  StatTile,
} from "@/components/common";
import { FinancePanel } from "@/components/dashboard/finance-panel";
import { ToursList } from "@/components/dashboard/tours-list";
import { CaretakerManager } from "@/components/landlord/caretaker-manager";
import { MediaManagerDialog } from "@/components/landlord/media-manager-dialog";
import { PropertyFormDialog } from "@/components/landlord/property-form-dialog";
import { MediaImage } from "@/components/listings/listing-card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, errorMessage } from "@/lib/api-client";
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

const TABS = ["listings", "tours", "leads", "requests", "caretakers", "money"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/dashboard/landlord")({
  validateSearch: z.object({ tab: z.enum(TABS).optional().catch(undefined) }),
  beforeLoad: ({ context }) => {
    if (context.user.role !== "landlord" && context.user.role !== "caretaker") {
      throw redirect({ to: dashboardPath(context.user.role) });
    }
  },
  head: () => privateHead("Landlord dashboard"),
  component: LandlordDashboard,
});

function LandlordDashboard() {
  const { user } = Route.useRouteContext();
  const { tab = "listings" } = Route.useSearch();
  const navigate = useNavigate({ from: "/dashboard/landlord" });
  const queryClient = useQueryClient();
  const isLandlord = user.role === "landlord";
  const canHost = isLandlord || user.canHostTours;
  const canToggle = isLandlord || user.canUpdateVacancy;

  const query = useQuery({
    queryKey: ["landlord-overview"],
    queryFn: () => apiFetch<LandlordOverview>("/api/landlord/overview"),
  });
  const caretakers = useCaretakers(isLandlord);
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ["landlord-overview"] });

  const [form, setForm] = useState<{ open: boolean; propertyId?: string | undefined }>({
    open: false,
  });
  const [mediaFor, setMediaFor] = useState<string | null>(null);
  const properties = query.data?.properties ?? [];
  const setTab = (next: Tab) => void navigate({ search: { tab: next }, replace: true });

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow={isLandlord ? "Landlord" : "Caretaker"}
        title={`Hi ${firstName(user.fullName)}`}
        description={
          isLandlord
            ? user.isVerified
              ? "Your listings publish instantly with a verified badge."
              : "New listings are reviewed by an admin before going live. Verification adds a trust badge."
            : "Homes your landlord has assigned to you."
        }
        action={
          isLandlord ? (
            <Button variant="cta" onClick={() => setForm({ open: true })}>
              <Plus /> List property
            </Button>
          ) : undefined
        }
      />

      {query.isPending ? (
        <LoadingCards count={5} className="lg:grid-cols-5" />
      ) : query.isError ? (
        <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <StatTile label="Listings" value={String(query.data.kpis.listings)} icon={Home} />
            <StatTile label="Vacant now" value={String(query.data.kpis.vacant)} icon={Home} />
            <StatTile
              label="Upcoming tours"
              value={String(query.data.kpis.upcomingTours)}
              icon={CalendarDays}
            />
            <StatTile
              label="Leads, last 30 days"
              value={String(query.data.kpis.leads30d)}
              icon={MessageCircle}
            />
            <StatTile
              label="Listing views"
              value={query.data.kpis.views.toLocaleString("en-KE")}
              icon={Eye}
            />
          </div>

          <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
            <TabsList className="h-auto flex-wrap justify-start">
              <TabsTrigger value="listings">Listings</TabsTrigger>
              <TabsTrigger value="tours">Tours</TabsTrigger>
              <TabsTrigger value="leads">Leads</TabsTrigger>
              {isLandlord ? (
                <>
                  <TabsTrigger value="requests">House requests</TabsTrigger>
                  <TabsTrigger value="caretakers">Caretakers</TabsTrigger>
                  <TabsTrigger value="money">Money & payouts</TabsTrigger>
                </>
              ) : null}
            </TabsList>

            <TabsContent value="listings" className="mt-4 space-y-3">
              {properties.length ? (
                properties.map((p) => (
                  <PropertyRow
                    key={p.id}
                    property={p}
                    isLandlord={isLandlord}
                    canToggle={canToggle}
                    onEdit={() => setForm({ open: true, propertyId: p.id })}
                    onMedia={() => setMediaFor(p.id)}
                    onChanged={refresh}
                  />
                ))
              ) : (
                <EmptyState
                  title={isLandlord ? "No listings yet" : "No homes assigned yet"}
                  body={
                    isLandlord
                      ? "List your first property with photos and a walkthrough video."
                      : "Ask your landlord to assign homes to you."
                  }
                  action={
                    isLandlord ? (
                      <Button variant="cta" onClick={() => setForm({ open: true })}>
                        <Plus /> List property
                      </Button>
                    ) : undefined
                  }
                />
              )}
            </TabsContent>

            <TabsContent value="tours" className="mt-4">
              {!canHost ? (
                <p className="mb-3 rounded-lg bg-muted p-3 text-sm">
                  Your landlord hasn't allowed you to confirm or host tours.
                </p>
              ) : null}
              <ToursList
                tours={query.data.tours}
                viewer="host"
                canHost={canHost}
                onChanged={refresh}
              />
            </TabsContent>

            <TabsContent value="leads" className="mt-4">
              {query.data.leads.length ? (
                <ul className="space-y-3">
                  {query.data.leads.map((lead) => (
                    <li key={lead.id} className="rounded-2xl border border-border bg-card p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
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
                        <div className="flex gap-2">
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
                  ))}
                </ul>
              ) : (
                <EmptyState
                  title="No leads yet"
                  body="Messages from house hunters about your homes appear here."
                />
              )}
            </TabsContent>

            {isLandlord ? (
              <>
                <TabsContent value="requests" className="mt-4 space-y-3">
                  {query.data.matchingRequests.length ? (
                    query.data.matchingRequests.map((request) => (
                      <RespondCard key={request.id} request={request} properties={properties} />
                    ))
                  ) : (
                    <EmptyState
                      title="No matching requests"
                      body="Requests for the areas and home types you list will appear here."
                    />
                  )}
                  <Link
                    to="/requests"
                    className="inline-block text-sm font-semibold text-primary-strong underline underline-offset-4"
                  >
                    See every open request
                  </Link>
                </TabsContent>
                <TabsContent value="caretakers" className="mt-4">
                  <CaretakerManager properties={properties} onChanged={refresh} />
                </TabsContent>
                <TabsContent value="money" className="mt-4">
                  <FinancePanel />
                </TabsContent>
              </>
            ) : null}
          </Tabs>
        </>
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
