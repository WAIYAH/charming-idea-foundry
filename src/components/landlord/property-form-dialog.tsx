import { Loader2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { controlClass, Field, NativeSelect } from "@/components/common";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { ApiRequestError, apiFetch, errorMessage } from "@/lib/api-client";
import {
  GATE_LABELS,
  GATES,
  HOUSE_TYPE_LABELS,
  HOUSE_TYPES,
  WATER_SOURCE_LABELS,
  WATER_SOURCES,
  type CaretakerView,
  type ManagedProperty,
} from "@/lib/domain";
import { NEIGHBORHOODS } from "@/lib/neighborhoods";
import { propertyInputSchema } from "@/lib/validation";

function readForm(form: FormData) {
  const caretakerId = String(form.get("caretakerId") ?? "");
  return {
    title: form.get("title"),
    neighborhood: form.get("neighborhood"),
    houseType: form.get("houseType"),
    rentKes: form.get("rentKes"),
    depositKes: form.get("depositKes"),
    viewingFeeKes: form.get("viewingFeeKes"),
    walkingMinsUoem: form.get("walkingMinsUoem"),
    nearestGate: form.get("nearestGate"),
    waterSource: form.get("waterSource"),
    hasWifi: form.get("hasWifi") === "on",
    isTokenMeter: form.get("isTokenMeter") === "on",
    description: form.get("description") ?? "",
    caretakerId: caretakerId || null,
  };
}

export function PropertyFormDialog({
  open,
  onOpenChange,
  property,
  caretakers,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Present when editing. */
  property?: ManagedProperty | undefined;
  caretakers: CaretakerView[];
  onSaved: (propertyId: string) => void;
}) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const editing = Boolean(property);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = propertyInputSchema.safeParse(readForm(new FormData(event.currentTarget)));
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues) fields[String(issue.path[0])] ??= issue.message;
      setErrors(fields);
      return;
    }
    setSaving(true);
    setErrors({});
    try {
      if (property) {
        await apiFetch(`/api/properties/${property.id}`, { method: "PATCH", json: parsed.data });
        toast.success("Listing updated.");
        onSaved(property.id);
      } else {
        const created = await apiFetch<{ id: string; moderationStatus: string }>(
          "/api/properties",
          { json: parsed.data },
        );
        toast.success(
          created.moderationStatus === "approved"
            ? "Listing published. Now add photos and a walkthrough video."
            : "Listing saved and sent for admin review. Add photos and a video meanwhile.",
        );
        onSaved(created.id);
      }
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiRequestError && error.fields) setErrors(error.fields);
      toast.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  const p = property;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">
            {editing ? "Edit listing" : "List a property"}
          </DialogTitle>
          <DialogDescription>
            Accurate details mean fewer wasted viewings.{" "}
            {editing ? "The link to this listing won't change." : ""}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
          <Field label="Listing title" error={errors["title"]} className="sm:col-span-2">
            {(a11y) => (
              <input
                {...a11y}
                name="title"
                defaultValue={p?.title}
                maxLength={100}
                placeholder="e.g. Bright bedsitter near Kangaru Gate"
                className={controlClass}
              />
            )}
          </Field>
          <Field label="Neighbourhood" error={errors["neighborhood"]}>
            {(a11y) => (
              <NativeSelect
                {...a11y}
                name="neighborhood"
                defaultValue={p?.neighborhood ?? "kangaru"}
              >
                {NEIGHBORHOODS.map((n) => (
                  <option key={n.slug} value={n.slug}>
                    {n.name}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Home type" error={errors["houseType"]}>
            {(a11y) => (
              <NativeSelect {...a11y} name="houseType" defaultValue={p?.houseType ?? "bedsitter"}>
                {HOUSE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {HOUSE_TYPE_LABELS[t]}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Rent per month (KES)" error={errors["rentKes"]}>
            {(a11y) => (
              <input
                {...a11y}
                name="rentKes"
                type="number"
                inputMode="numeric"
                min={500}
                step={100}
                defaultValue={p?.rentKes ?? 6500}
                className={controlClass}
              />
            )}
          </Field>
          <Field label="Deposit (KES)" error={errors["depositKes"]}>
            {(a11y) => (
              <input
                {...a11y}
                name="depositKes"
                type="number"
                inputMode="numeric"
                min={0}
                step={100}
                defaultValue={p?.depositKes ?? 6500}
                className={controlClass}
              />
            )}
          </Field>
          <Field
            label="Viewing fee (KES)"
            error={errors["viewingFeeKes"]}
            hint="0 for free tours. Held in escrow until after the tour."
          >
            {(a11y) => (
              <input
                {...a11y}
                name="viewingFeeKes"
                type="number"
                inputMode="numeric"
                min={0}
                max={5000}
                step={50}
                defaultValue={p?.viewingFeeKes ?? 0}
                className={controlClass}
              />
            )}
          </Field>
          <Field label="Walking minutes to UoEm" error={errors["walkingMinsUoem"]}>
            {(a11y) => (
              <input
                {...a11y}
                name="walkingMinsUoem"
                type="number"
                inputMode="numeric"
                min={1}
                max={120}
                defaultValue={p?.walkingMinsUoem ?? 10}
                className={controlClass}
              />
            )}
          </Field>
          <Field label="Nearest gate" error={errors["nearestGate"]}>
            {(a11y) => (
              <NativeSelect
                {...a11y}
                name="nearestGate"
                defaultValue={p?.nearestGate ?? "main_gate"}
              >
                {GATES.map((g) => (
                  <option key={g} value={g}>
                    {GATE_LABELS[g]}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Water" error={errors["waterSource"]}>
            {(a11y) => (
              <NativeSelect
                {...a11y}
                name="waterSource"
                defaultValue={p?.waterSource ?? "borehole"}
              >
                {WATER_SOURCES.map((w) => (
                  <option key={w} value={w}>
                    {WATER_SOURCE_LABELS[w]}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <fieldset className="flex flex-wrap gap-4 sm:col-span-2">
            <legend className="sr-only">Utilities</legend>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                name="hasWifi"
                defaultChecked={p?.hasWifi}
                className="size-4 accent-[var(--primary-strong)]"
              />{" "}
              Wi-Fi ready
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                name="isTokenMeter"
                defaultChecked={p?.isTokenMeter ?? true}
                className="size-4 accent-[var(--primary-strong)]"
              />{" "}
              Own token meter
            </label>
          </fieldset>
          <Field
            label="Caretaker"
            error={errors["caretakerId"]}
            hint="Caretakers can toggle vacancy and host tours, if you allow it."
          >
            {(a11y) => (
              <NativeSelect {...a11y} name="caretakerId" defaultValue={p?.caretakerId ?? ""}>
                <option value="">No caretaker — I'll handle it</option>
                {caretakers
                  .filter((c) => c.isActive)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName}
                    </option>
                  ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Description" error={errors["description"]} className="sm:col-span-2">
            {(a11y) => (
              <Textarea
                {...a11y}
                name="description"
                rows={4}
                maxLength={4000}
                defaultValue={p?.description}
                placeholder="Security, water reliability, nearby shops and matatu stage, house rules…"
              />
            )}
          </Field>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="cta" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" /> : null}{" "}
              {editing ? "Save changes" : "Create listing"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
