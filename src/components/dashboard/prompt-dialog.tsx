import { Loader2 } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";

import { controlClass, Field } from "@/components/common";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage } from "@/lib/api-client";

/** Small dialog that collects one text value (a reason, a note or a link) before an action. */
export function PromptDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  input = "textarea",
  required = true,
  minLength = 0,
  confirmLabel,
  destructive = false,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  label: string;
  input?: "textarea" | "url";
  required?: boolean;
  minLength?: number;
  confirmLabel: string;
  destructive?: boolean;
  onSubmit: (value: string) => Promise<void>;
}) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get("value") ?? "").trim();
    if (required && value.length < Math.max(1, minLength)) {
      setError(minLength > 1 ? `Write at least ${minLength} characters.` : "This is required.");
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await onSubmit(value);
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">{title}</DialogTitle>
          {description ? <DialogDescription>{description}</DialogDescription> : null}
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Field label={label} error={error}>
            {(a11y) =>
              input === "url" ? (
                <input
                  {...a11y}
                  name="value"
                  type="url"
                  inputMode="url"
                  placeholder="https://meet.google.com/…"
                  className={controlClass}
                />
              ) : (
                <Textarea {...a11y} name="value" rows={3} maxLength={1000} />
              )
            }
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Back
            </Button>
            <Button type="submit" variant={destructive ? "destructive" : "default"} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : null} {confirmLabel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
