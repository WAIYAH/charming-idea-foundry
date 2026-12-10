import { Link, useLocation } from "@tanstack/react-router";
import { Flag, Loader2, MessageCircle, Send } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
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
  HOUSE_TYPE_LABELS,
  HOUSE_TYPES,
  REPORT_REASON_LABELS,
  REPORT_REASONS,
  type InquiryChannel,
  type NeighborhoodSlug,
} from "@/lib/domain";
import { formatPhone } from "@/lib/format";
import { NEIGHBORHOODS } from "@/lib/neighborhoods";
import { useSessionUser } from "@/lib/session";

type DialogProps = { open: boolean; onOpenChange: (open: boolean) => void };

function fieldsFrom(error: unknown): Record<string, string> {
  return error instanceof ApiRequestError && error.fields ? error.fields : {};
}

/** Contact the host in-app or hand off to WhatsApp. Both are recorded as a lead. */
export function InquiryDialog({
  property,
  open,
  onOpenChange,
}: DialogProps & { property: { id: string; title: string } }) {
  const user = useSessionUser();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState<InquiryChannel | null>(null);
  const [result, setResult] = useState<{
    channel: InquiryChannel;
    whatsappUrl: string;
    contactName: string;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setResult(null);
      setErrors({});
    }
  }, [open]);

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const channel = (submitter?.value ?? "in_app") as InquiryChannel;
    const form = new FormData(event.currentTarget);
    setSending(channel);
    setErrors({});
    try {
      const response = await apiFetch<{ whatsappUrl: string; contactName: string }>(
        `/api/properties/${property.id}/inquiries`,
        {
          json: {
            name: form.get("name"),
            phone: form.get("phone"),
            message: form.get("message"),
            channel,
          },
        },
      );
      setResult({ channel, ...response });
    } catch (error) {
      setErrors(fieldsFrom(error));
      toast.error(errorMessage(error));
    } finally {
      setSending(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Ask about this home</DialogTitle>
          <DialogDescription>{property.title}</DialogDescription>
        </DialogHeader>
        {result ? (
          <div role="status" className="space-y-3 text-sm">
            <p className="font-semibold text-primary-strong">
              {result.channel === "in_app"
                ? `Sent. ${result.contactName} will see your message and can call or WhatsApp you.`
                : `Ready — continue the chat with ${result.contactName} on WhatsApp.`}
            </p>
            <Button
              asChild
              variant={result.channel === "whatsapp" ? "default" : "outline"}
              className="w-full"
            >
              <a href={result.whatsappUrl} target="_blank" rel="noopener noreferrer">
                <MessageCircle /> Open WhatsApp chat
              </a>
            </Button>
          </div>
        ) : (
          <form onSubmit={send} className="space-y-3" noValidate>
            <Field label="Your name" error={errors["name"]}>
              {(a11y) => (
                <input
                  {...a11y}
                  name="name"
                  autoComplete="name"
                  defaultValue={user?.fullName ?? ""}
                  className={controlClass}
                />
              )}
            </Field>
            <Field label="Phone number" error={errors["phone"]}>
              {(a11y) => (
                <input
                  {...a11y}
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  defaultValue={user ? formatPhone(user.phone) : ""}
                  className={controlClass}
                />
              )}
            </Field>
            <Field label="Message" error={errors["message"]}>
              {(a11y) => (
                <Textarea
                  {...a11y}
                  name="message"
                  rows={3}
                  maxLength={1000}
                  defaultValue="Is this house still available?"
                />
              )}
            </Field>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                type="submit"
                name="channel"
                value="in_app"
                variant="outline"
                disabled={sending !== null}
              >
                {sending === "in_app" ? <Loader2 className="animate-spin" /> : <Send />} Send in-app
              </Button>
              <Button type="submit" name="channel" value="whatsapp" disabled={sending !== null}>
                {sending === "whatsapp" ? <Loader2 className="animate-spin" /> : <MessageCircle />}{" "}
                Use WhatsApp
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ReportListingDialog({
  propertyId,
  open,
  onOpenChange,
}: DialogProps & { propertyId: string }) {
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    try {
      await apiFetch(`/api/properties/${propertyId}/reports`, {
        json: { reason: form.get("reason"), details: form.get("details") },
      });
      toast.success("Thanks — an admin will review this listing.");
      onOpenChange(false);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display text-xl">
            <Flag aria-hidden className="size-5 text-coral-strong" /> Report this listing
          </DialogTitle>
          <DialogDescription>
            Never pay a deposit before viewing. Tell us what looks wrong.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <Field label="What's the problem?">
            {(a11y) => (
              <NativeSelect {...a11y} name="reason" defaultValue="fake">
                {REPORT_REASONS.map((reason) => (
                  <option key={reason} value={reason}>
                    {REPORT_REASON_LABELS[reason]}
                  </option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field label="Details (optional)">
            {(a11y) => <Textarea {...a11y} name="details" rows={3} maxLength={1000} />}
          </Field>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? <Loader2 className="animate-spin" /> : null} Send report
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function PostRequestDialog({
  open,
  onOpenChange,
  defaultNeighborhood,
  onPosted,
}: DialogProps & {
  defaultNeighborhood?: NeighborhoodSlug | undefined;
  onPosted?: (() => void) | undefined;
}) {
  const user = useSessionUser();
  const location = useLocation();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setErrors({});
    try {
      await apiFetch("/api/requests", {
        json: {
          neighborhood: form.get("neighborhood"),
          houseType: form.get("houseType"),
          maxBudgetKes: form.get("maxBudgetKes"),
          requirements: form.get("requirements"),
        },
      });
      toast.success("Request posted. Landlords with a match can respond.");
      onOpenChange(false);
      onPosted?.();
    } catch (error) {
      setErrors(fieldsFrom(error));
      toast.error(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Tell landlords what you need</DialogTitle>
          <DialogDescription>
            Your request appears on the public board with your first name only.
          </DialogDescription>
        </DialogHeader>
        {user?.role !== "tenant" ? (
          <div className="space-y-3 text-sm">
            <p>
              {user
                ? "House requests are posted from a house-hunter account."
                : "Log in as a house hunter to post a request."}
            </p>
            {!user ? (
              <div className="flex gap-2">
                <Button asChild>
                  <Link to="/login" search={{ redirect: location.href }}>
                    Log in
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/register" search={{ role: "tenant", redirect: location.href }}>
                    Create account
                  </Link>
                </Button>
              </div>
            ) : null}
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3" noValidate>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Area" error={errors["neighborhood"]}>
                {(a11y) => (
                  <NativeSelect
                    {...a11y}
                    name="neighborhood"
                    defaultValue={defaultNeighborhood ?? "kangaru"}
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
                  <NativeSelect {...a11y} name="houseType" defaultValue="bedsitter">
                    {HOUSE_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {HOUSE_TYPE_LABELS[t]}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
            </div>
            <Field label="Maximum rent per month (KES)" error={errors["maxBudgetKes"]}>
              {(a11y) => (
                <input
                  {...a11y}
                  name="maxBudgetKes"
                  type="number"
                  inputMode="numeric"
                  min={500}
                  step={100}
                  defaultValue={7000}
                  className={controlClass}
                />
              )}
            </Field>
            <Field label="What matters most?" error={errors["requirements"]}>
              {(a11y) => (
                <Textarea
                  {...a11y}
                  name="requirements"
                  rows={3}
                  maxLength={1000}
                  placeholder="e.g. Reliable water, secure gate, move in by January"
                />
              )}
            </Field>
            <Button type="submit" variant="cta" className="h-11 w-full" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : null} Post request
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
