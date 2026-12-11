import { useQuery } from "@tanstack/react-query";
import { Banknote, Building2, Lock, Percent, Search, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, LabelList, Line, LineChart, XAxis, YAxis } from "recharts";

import { ErrorState, LoadingCards, StatTile } from "@/components/common";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { HOUSE_TYPE_LABELS, HOUSE_TYPES, type AdminReports } from "@/lib/domain";
import { formatKes } from "@/lib/format";
import { neighborhoodName } from "@/lib/neighborhoods";

// One series per chart, so every mark uses the single brand hue (validated against the
// white card surface with the dataviz palette script).
const searchConfig = {
  searches: { label: "Searches", color: "var(--primary)" },
} satisfies ChartConfig;
const rentConfig = {
  rent: { label: "Average rent", color: "var(--primary)" },
} satisfies ChartConfig;

const pct = (ratio: number) => `${Math.round(ratio * 100)}%`;
/** One tick style per axis: compact (3.5K, 10.5K) once the axis reaches 10,000, in full below it. */
const tickFormatter = (axisMax: number) => (value: number) =>
  value === 0
    ? "0"
    : axisMax >= 10_000
      ? `${Number((value / 1000).toFixed(1))}K`
      : value.toLocaleString("en-KE");
const monthLabel = (month: string) =>
  new Intl.DateTimeFormat("en-KE", { month: "short", year: "2-digit", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );

/** Listing-weighted average rent per month across all areas. */
function monthlyRent(rows: AdminReports["rentTrend"]) {
  const byMonth = new Map<string, { total: number; listings: number }>();
  for (const row of rows) {
    const m = byMonth.get(row.month) ?? { total: 0, listings: 0 };
    m.total += row.avgRentKes * row.listings;
    m.listings += row.listings;
    byMonth.set(row.month, m);
  }
  return [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, m]) => ({
      month: monthLabel(month),
      rent: Math.round(m.total / m.listings),
      listings: m.listings,
    }));
}

export function ReportsPanel() {
  const query = useQuery({
    queryKey: ["admin-reports"],
    queryFn: () => apiFetch<AdminReports>("/api/admin/reports"),
  });
  if (query.isPending) return <LoadingCards count={6} />;
  if (query.isError)
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;

  const r = query.data;
  const searches = [...r.neighborhoods]
    .sort((a, b) => b.searches30d - a.searches30d)
    .map((n) => ({ area: neighborhoodName(n.neighborhood), searches: n.searches30d }));
  const rentTrend = monthlyRent(r.rentTrend);
  const rentMax = Math.max(0, ...rentTrend.map((row) => row.rent));

  return (
    <div className="space-y-8">
      <section aria-label="Key numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatTile
          label="Approved listings"
          value={String(r.kpis.approvedListings)}
          note={`${r.kpis.vacant} vacant now`}
          icon={Building2}
        />
        <StatTile
          label="Occupancy"
          value={pct(r.kpis.occupancyRate)}
          note={`${r.kpis.taken} of ${r.kpis.approvedListings} homes taken`}
          icon={Percent}
        />
        <StatTile
          label="Searches, last 30 days"
          value={r.kpis.searches30d.toLocaleString("en-KE")}
          note={`${r.kpis.openRequests} open house requests`}
          icon={Search}
        />
        <StatTile
          label="Users"
          value={String(r.kpis.tenants + r.kpis.landlords + r.kpis.caretakers)}
          note={`${r.kpis.tenants} tenants · ${r.kpis.landlords} landlords · ${r.kpis.caretakers} caretakers`}
          icon={Users}
        />
        <StatTile
          label="Held in escrow"
          value={formatKes(r.escrow.byStatus.held.amountKes)}
          note={`${r.escrow.byStatus.held.count} viewing fees · ${r.escrow.byStatus.disputed.count} disputed`}
          icon={Lock}
        />
        <StatTile
          label="Platform revenue"
          value={formatKes(r.escrow.platformRevenueKes)}
          note={`From ${r.escrow.byStatus.released.count} released fees`}
          icon={Banknote}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <figure className="rounded-2xl border border-border bg-card p-5">
          <figcaption>
            <h2 className="font-display text-lg font-bold">Searches by area, last 30 days</h2>
            <p className="text-xs text-muted-foreground">
              Filtered home searches that named an area
            </p>
          </figcaption>
          <ChartContainer config={searchConfig} className="mt-4 aspect-auto h-64 w-full">
            <BarChart
              data={searches}
              layout="vertical"
              margin={{ left: 4, right: 36 }}
              barCategoryGap={8}
            >
              <CartesianGrid horizontal={false} strokeDasharray="0" />
              <XAxis type="number" hide />
              <YAxis type="category" dataKey="area" width={92} tickLine={false} axisLine={false} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent indicator="line" />} />
              <Bar
                dataKey="searches"
                fill="var(--color-searches)"
                barSize={18}
                radius={[0, 4, 4, 0]}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="searches"
                  position="right"
                  className="fill-foreground text-xs font-semibold"
                />
              </Bar>
            </BarChart>
          </ChartContainer>
        </figure>

        <figure className="rounded-2xl border border-border bg-card p-5">
          <figcaption>
            <h2 className="font-display text-lg font-bold">Occupancy by area</h2>
            <p className="text-xs text-muted-foreground">Share of approved listings marked taken</p>
          </figcaption>
          <ul className="mt-4 space-y-4">
            {r.neighborhoods.map((n) => (
              <li
                key={n.neighborhood}
                className="grid grid-cols-[6.5rem_1fr_auto] items-center gap-3 text-sm"
              >
                <span className="font-semibold">{neighborhoodName(n.neighborhood)}</span>
                <span
                  className="h-2.5 overflow-hidden rounded-full bg-emerald-soft"
                  role="meter"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(n.occupancyRate * 100)}
                  aria-label={`${neighborhoodName(n.neighborhood)} occupancy`}
                >
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: pct(n.occupancyRate) }}
                  />
                </span>
                <span className="tabular-nums text-muted-foreground">
                  {pct(n.occupancyRate)} · {n.taken}/{n.listings}
                </span>
              </li>
            ))}
          </ul>
        </figure>
      </div>

      <figure className="rounded-2xl border border-border bg-card p-5">
        <figcaption>
          <h2 className="font-display text-lg font-bold">
            Average asking rent of new listings, by month
          </h2>
          <p className="text-xs text-muted-foreground">
            KES per month, all areas. The mix of home types listed changes month to month, so a jump
            can mean more one-bedrooms were listed rather than prices rising.
          </p>
        </figcaption>
        {rentTrend.length > 1 ? (
          <ChartContainer config={rentConfig} className="mt-4 aspect-auto h-64 w-full">
            <LineChart data={rentTrend} margin={{ left: 0, right: 16, top: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray="0" />
              <XAxis dataKey="month" tickLine={false} axisLine={false} />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={44}
                tickFormatter={tickFormatter(rentMax)}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    indicator="line"
                    formatter={(value) => formatKes(Number(value))}
                  />
                }
              />
              <Line
                dataKey="rent"
                type="monotone"
                isAnimationActive={false}
                stroke="var(--color-rent)"
                strokeWidth={2}
                dot={{ r: 4, fill: "var(--color-rent)", stroke: "var(--card)", strokeWidth: 2 }}
                activeDot={{ r: 5, stroke: "var(--card)", strokeWidth: 2 }}
              />
            </LineChart>
          </ChartContainer>
        ) : (
          <p className="mt-4 text-sm text-muted-foreground">Not enough months of listings yet.</p>
        )}
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-semibold text-primary-strong">
            Show as table
          </summary>
          <Table className="mt-2">
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead className="text-right">Average rent</TableHead>
                <TableHead className="text-right">New listings</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {rentTrend.map((row) => (
                <TableRow key={row.month}>
                  <TableCell>{row.month}</TableCell>
                  <TableCell className="text-right">{formatKes(row.rent)}</TableCell>
                  <TableCell className="text-right">{row.listings}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </details>
      </figure>

      <section
        aria-labelledby="supply-demand"
        className="overflow-x-auto rounded-2xl border border-border bg-card p-5"
      >
        <h2 id="supply-demand" className="font-display text-lg font-bold">
          Demand and supply by area
        </h2>
        <Table className="mt-3">
          <TableHeader>
            <TableRow>
              <TableHead>Area</TableHead>
              <TableHead className="text-right">Listings</TableHead>
              <TableHead className="text-right">Vacant</TableHead>
              <TableHead className="text-right">Occupancy</TableHead>
              <TableHead className="text-right">Avg rent</TableHead>
              <TableHead className="text-right">Searches (30d)</TableHead>
              <TableHead className="text-right">Open requests</TableHead>
              <TableHead className="text-right">Listing views</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {r.neighborhoods.map((n) => (
              <TableRow key={n.neighborhood}>
                <TableCell className="font-semibold">{neighborhoodName(n.neighborhood)}</TableCell>
                <TableCell className="text-right">{n.listings}</TableCell>
                <TableCell className="text-right">{n.vacant}</TableCell>
                <TableCell className="text-right">{pct(n.occupancyRate)}</TableCell>
                <TableCell className="text-right">
                  {n.avgRentKes ? formatKes(n.avgRentKes) : "—"}
                </TableCell>
                <TableCell className="text-right">{n.searches30d}</TableCell>
                <TableCell className="text-right">{n.openRequests}</TableCell>
                <TableCell className="text-right">{n.views.toLocaleString("en-KE")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <section
        aria-labelledby="rent-by-type"
        className="overflow-x-auto rounded-2xl border border-border bg-card p-5"
      >
        <h2 id="rent-by-type" className="font-display text-lg font-bold">
          Average rent by area and home type
        </h2>
        <Table className="mt-3">
          <TableHeader>
            <TableRow>
              <TableHead>Area</TableHead>
              {HOUSE_TYPES.map((t) => (
                <TableHead key={t} className="text-right">
                  {HOUSE_TYPE_LABELS[t]}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {r.neighborhoods.map((n) => (
              <TableRow key={n.neighborhood}>
                <TableCell className="font-semibold">{neighborhoodName(n.neighborhood)}</TableCell>
                {HOUSE_TYPES.map((t) => {
                  const cell = r.rentByType.find(
                    (x) => x.neighborhood === n.neighborhood && x.houseType === t,
                  );
                  return (
                    <TableCell key={t} className="text-right">
                      {cell ? `${formatKes(cell.avgRentKes)} (${cell.listings})` : "—"}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <p className="mt-2 text-xs text-muted-foreground">Number of listings in brackets.</p>
      </section>
    </div>
  );
}
