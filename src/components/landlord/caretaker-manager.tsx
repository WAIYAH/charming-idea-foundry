import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Loader2, Phone, UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { controlClass, EmptyState, ErrorState, Field, LoadingCards } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ApiRequestError, apiFetch, errorMessage } from "@/lib/api-client";
import type { CaretakerView, ManagedProperty } from "@/lib/domain";
import { formatPhone } from "@/lib/format";
import { useCaretakers } from "@/lib/use-caretakers";

export function CaretakerManager({
  properties,
  onChanged,
}: {
  properties: ManagedProperty[];
  onChanged: () => void;
}) {
  const queryClient = useQueryClient();
  const caretakers = useCaretakers(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [adding, setAdding] = useState(false);

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["caretakers"] });
    onChanged();
  };

  async function update(caretaker: CaretakerView, json: Partial<CaretakerView>, success: string) {
    setBusyId(caretaker.id);
    try {
      await apiFetch(`/api/caretakers/${caretaker.id}`, { method: "PATCH", json });
      toast.success(success);
      refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusyId(null);
    }
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setAdding(true);
    setErrors({});
    try {
      await apiFetch("/api/caretakers", {
        json: {
          fullName: form.get("fullName"),
          phone: form.get("phone"),
          password: form.get("password"),
          canUpdateVacancy: form.get("canUpdateVacancy") === "on",
          canHostTours: form.get("canHostTours") === "on",
        },
      });
      toast.success("Caretaker added. Share their phone number and password with them.");
      formElement.reset();
      refresh();
    } catch (error) {
      if (error instanceof ApiRequestError && error.fields) setErrors(error.fields);
      toast.error(errorMessage(error));
    } finally {
      setAdding(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
      <section aria-labelledby="caretakers-heading" className="space-y-3">
        <h2 id="caretakers-heading" className="font-display text-lg font-bold">
          Your caretakers
        </h2>
        {caretakers.isPending ? (
          <LoadingCards count={2} className="lg:grid-cols-1" />
        ) : caretakers.isError ? (
          <ErrorState
            message={errorMessage(caretakers.error)}
            onRetry={() => void caretakers.refetch()}
          />
        ) : caretakers.data.length === 0 ? (
          <EmptyState
            title="No caretakers yet"
            body="Add the person who shows your houses so they can update vacancy and host tours."
          />
        ) : (
          caretakers.data.map((c) => (
            <CaretakerCard
              // Remount when the saved assignment changes so the checkboxes reset to it.
              key={`${c.id}:${c.propertyIds.join(",")}`}
              caretaker={c}
              properties={properties}
              busy={busyId === c.id}
              onUpdate={(json, success) => update(c, json, success)}
            />
          ))
        )}
      </section>

      <form
        method="post"
        onSubmit={add}
        className="h-fit space-y-3 rounded-2xl border border-border bg-card p-5"
        noValidate
      >
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <UserPlus aria-hidden className="size-5 text-primary" /> Add a caretaker
        </h2>
        <Field label="Full name" error={errors["fullName"]}>
          {(a11y) => (
            <input {...a11y} name="fullName" autoComplete="off" className={controlClass} />
          )}
        </Field>
        <Field label="Mobile number" error={errors["phone"]} hint="They log in with this number.">
          {(a11y) => (
            <input {...a11y} name="phone" type="tel" inputMode="tel" className={controlClass} />
          )}
        </Field>
        <Field
          label="Temporary password"
          error={errors["password"]}
          hint="At least 8 characters. Share it privately."
        >
          {(a11y) => (
            <input
              {...a11y}
              name="password"
              type="text"
              autoComplete="new-password"
              className={controlClass}
            />
          )}
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="canUpdateVacancy"
            defaultChecked
            className="size-4 accent-[var(--primary-strong)]"
          />{" "}
          Can mark homes vacant/taken
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="canHostTours"
            defaultChecked
            className="size-4 accent-[var(--primary-strong)]"
          />{" "}
          Can confirm and host tours
        </label>
        <Button type="submit" className="w-full" disabled={adding}>
          {adding ? <Loader2 className="animate-spin" /> : null} Add caretaker
        </Button>
      </form>
    </div>
  );
}

function CaretakerCard({
  caretaker: c,
  properties,
  busy,
  onUpdate,
}: {
  caretaker: CaretakerView;
  properties: ManagedProperty[];
  busy: boolean;
  onUpdate: (json: Partial<CaretakerView>, success: string) => Promise<void>;
}) {
  const [assigned, setAssigned] = useState<string[]>(c.propertyIds);
  const changed =
    assigned.length !== c.propertyIds.length || assigned.some((id) => !c.propertyIds.includes(id));

  return (
    <article className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="flex items-center gap-1.5 font-semibold">
            {c.fullName}
            {c.isVerified ? (
              <BadgeCheck aria-label="Verified" className="size-4 text-primary" />
            ) : null}
          </h3>
          <a
            href={`tel:+${c.phone}`}
            className="inline-flex items-center gap-1 text-sm text-primary-strong hover:underline"
          >
            <Phone aria-hidden className="size-3.5" /> {formatPhone(c.phone)}
          </a>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <Switch
            checked={c.isActive}
            disabled={busy}
            onCheckedChange={(isActive) =>
              void onUpdate(
                { isActive },
                isActive ? "Caretaker reactivated." : "Caretaker deactivated.",
              )
            }
          />
          {c.isActive ? "Active" : "Inactive"}
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <Switch
            checked={c.canUpdateVacancy}
            disabled={busy}
            onCheckedChange={(v) => void onUpdate({ canUpdateVacancy: v }, "Permission updated.")}
          />
          Vacancy updates
        </label>
        <label className="flex items-center gap-2">
          <Switch
            checked={c.canHostTours}
            disabled={busy}
            onCheckedChange={(v) => void onUpdate({ canHostTours: v }, "Permission updated.")}
          />
          Hosts tours
        </label>
      </div>
      <fieldset className="mt-3">
        <legend className="text-xs font-semibold text-muted-foreground">Assigned homes</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {properties.map((p) => (
            <label
              key={p.id}
              className="flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs"
            >
              <input
                type="checkbox"
                checked={assigned.includes(p.id)}
                onChange={(e) =>
                  setAssigned((current) =>
                    e.currentTarget.checked
                      ? [...current, p.id]
                      : current.filter((id) => id !== p.id),
                  )
                }
                className="accent-[var(--primary-strong)]"
              />
              {p.title}
            </label>
          ))}
        </div>
        {changed ? (
          <Button
            size="sm"
            className="mt-2"
            disabled={busy}
            onClick={() => void onUpdate({ propertyIds: assigned }, "Assignments saved.")}
          >
            Save assignments
          </Button>
        ) : null}
      </fieldset>
    </article>
  );
}
