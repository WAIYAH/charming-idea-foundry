import { Search, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { controlClass, NativeSelect } from "@/components/common";
import { Button } from "@/components/ui/button";
import { GATE_LABELS, GATES, HOUSE_TYPE_LABELS, HOUSE_TYPES, PROPERTY_SORTS } from "@/lib/domain";
import { formatKes } from "@/lib/format";
import { NEIGHBORHOODS } from "@/lib/neighborhoods";
import { cn } from "@/lib/utils";

/** URL search state for the home page (all optional; the API applies defaults). */
export type HomeSearch = {
  q?: string | undefined;
  neighborhood?: (typeof NEIGHBORHOODS)[number]["slug"] | undefined;
  house_type?: (typeof HOUSE_TYPES)[number] | undefined;
  max_rent?: number | undefined;
  max_walk?: number | undefined;
  gate?: (typeof GATES)[number] | undefined;
  water?: "borehole" | "county" | undefined;
  wifi?: boolean | undefined;
  token_meter?: boolean | undefined;
  status?: "vacant" | "taken" | "all" | undefined;
  sort?: (typeof PROPERTY_SORTS)[number] | undefined;
  page?: number | undefined;
};

const SORT_LABELS: Record<(typeof PROPERTY_SORTS)[number], string> = {
  newest: "Newest first",
  rent_asc: "Rent: low to high",
  rent_desc: "Rent: high to low",
  walk_asc: "Closest to campus",
};

const RENT_OPTIONS = [4000, 5000, 6000, 7000, 8000, 10000, 12000, 15000, 20000];

function activeFilterCount(search: HomeSearch): number {
  const keys: (keyof HomeSearch)[] = [
    "house_type",
    "max_rent",
    "max_walk",
    "gate",
    "water",
    "wifi",
    "token_meter",
  ];
  return (
    keys.filter((k) => search[k] !== undefined && search[k] !== false).length +
    (search.status === "all" ? 1 : 0)
  );
}

export function ListingFilters({
  search,
  onChange,
}: {
  search: HomeSearch;
  onChange: (next: HomeSearch) => void;
}) {
  const [query, setQuery] = useState(search.q ?? "");
  const [showMore, setShowMore] = useState(activeFilterCount(search) > 0);
  useEffect(() => setQuery(search.q ?? ""), [search.q]);

  const update = (patch: Partial<HomeSearch>) => onChange({ ...search, ...patch, page: undefined });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    update({ q: query.trim() || undefined });
  };
  const count = activeFilterCount(search);

  return (
    <section
      aria-label="Search rentals"
      className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5"
    >
      <form onSubmit={submit} className="flex flex-col gap-3 md:flex-row">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Search homes</span>
          <Search
            aria-hidden
            className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.currentTarget.value)}
            placeholder="Try “borehole” or “balcony”"
            className={cn(controlClass, "h-11 pl-9")}
            maxLength={80}
          />
        </label>
        <label className="md:w-52">
          <span className="sr-only">Neighborhood</span>
          <NativeSelect
            className="h-11"
            value={search.neighborhood ?? ""}
            onChange={(e) =>
              update({
                neighborhood: (e.currentTarget.value || undefined) as HomeSearch["neighborhood"],
              })
            }
          >
            <option value="">All areas near UoEm</option>
            {NEIGHBORHOODS.map((n) => (
              <option key={n.slug} value={n.slug}>
                {n.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        <div className="flex gap-2">
          <Button type="submit" className="h-11 flex-1 md:flex-none">
            <Search /> Search
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            aria-expanded={showMore}
            aria-controls="more-filters"
            onClick={() => setShowMore((v) => !v)}
          >
            <SlidersHorizontal /> Filters{count ? ` (${count})` : ""}
          </Button>
        </div>
      </form>

      {showMore ? (
        <div
          id="more-filters"
          className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <label className="text-xs font-semibold text-muted-foreground">
            Home type
            <NativeSelect
              className="mt-1 text-foreground"
              value={search.house_type ?? ""}
              onChange={(e) =>
                update({
                  house_type: (e.currentTarget.value || undefined) as HomeSearch["house_type"],
                })
              }
            >
              <option value="">Any type</option>
              {HOUSE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {HOUSE_TYPE_LABELS[t]}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            Maximum rent
            <NativeSelect
              className="mt-1 text-foreground"
              value={search.max_rent ?? ""}
              onChange={(e) =>
                update({
                  max_rent: e.currentTarget.value ? Number(e.currentTarget.value) : undefined,
                })
              }
            >
              <option value="">Any rent</option>
              {RENT_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  Up to {formatKes(r)}/mo
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            Walk to UoEm
            <NativeSelect
              className="mt-1 text-foreground"
              value={search.max_walk ?? ""}
              onChange={(e) =>
                update({
                  max_walk: e.currentTarget.value ? Number(e.currentTarget.value) : undefined,
                })
              }
            >
              <option value="">Any distance</option>
              {[5, 10, 15, 20].map((m) => (
                <option key={m} value={m}>
                  Up to {m} minutes
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            Nearest gate
            <NativeSelect
              className="mt-1 text-foreground"
              value={search.gate ?? ""}
              onChange={(e) =>
                update({ gate: (e.currentTarget.value || undefined) as HomeSearch["gate"] })
              }
            >
              <option value="">Either gate</option>
              {GATES.map((g) => (
                <option key={g} value={g}>
                  {GATE_LABELS[g]}
                </option>
              ))}
            </NativeSelect>
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            Water
            <NativeSelect
              className="mt-1 text-foreground"
              value={search.water ?? ""}
              onChange={(e) =>
                update({ water: (e.currentTarget.value || undefined) as HomeSearch["water"] })
              }
            >
              <option value="">Any water source</option>
              <option value="borehole">Borehole</option>
              <option value="county">County water</option>
            </NativeSelect>
          </label>
          <label className="text-xs font-semibold text-muted-foreground">
            Sort by
            <NativeSelect
              className="mt-1 text-foreground"
              value={search.sort ?? "newest"}
              onChange={(e) => update({ sort: e.currentTarget.value as HomeSearch["sort"] })}
            >
              {PROPERTY_SORTS.map((s) => (
                <option key={s} value={s}>
                  {SORT_LABELS[s]}
                </option>
              ))}
            </NativeSelect>
          </label>
          <fieldset className="flex flex-wrap items-end gap-2 sm:col-span-2">
            <legend className="sr-only">Amenities and availability</legend>
            <ToggleChip
              label="Wi-Fi ready"
              pressed={Boolean(search.wifi)}
              onToggle={(v) => update({ wifi: v || undefined })}
            />
            <ToggleChip
              label="Token meter"
              pressed={Boolean(search.token_meter)}
              onToggle={(v) => update({ token_meter: v || undefined })}
            />
            <ToggleChip
              label="Show taken homes"
              pressed={search.status === "all"}
              onToggle={(v) => update({ status: v ? "all" : undefined })}
            />
            {count || search.q || search.neighborhood ? (
              <Button type="button" variant="ghost" size="sm" onClick={() => onChange({})}>
                <X /> Clear all
              </Button>
            ) : null}
          </fieldset>
        </div>
      ) : null}
    </section>
  );
}

function ToggleChip({
  label,
  pressed,
  onToggle,
}: {
  label: string;
  pressed: boolean;
  onToggle: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onToggle(!pressed)}
      className={cn(
        "h-9 rounded-full border px-3 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-ring",
        pressed
          ? "border-primary/40 bg-emerald-soft text-primary-strong"
          : "border-border bg-card text-muted-foreground hover:bg-muted",
      )}
    >
      {label}
    </button>
  );
}
