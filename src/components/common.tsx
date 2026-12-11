import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Lock,
  RotateCcw,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { useId, type ReactNode, type SelectHTMLAttributes } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ESCROW_STATUS_LABELS, type EscrowStatus, type TourStatus } from "@/lib/domain";
import { cn } from "@/lib/utils";

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
  as: Heading = "h1",
}: {
  eyebrow?: string | undefined;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  as?: "h1" | "h2";
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-xs font-bold uppercase tracking-[0.13em] text-primary-strong">
            {eyebrow}
          </p>
        ) : null}
        <Heading className="mt-1 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          {title}
        </Heading>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export const textLinkClass =
  "text-sm font-semibold text-primary-strong underline-offset-4 hover:underline focus-visible:underline";

/** Heading for a block inside a page, with an optional link or action on the right. */
export function SectionTitle({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-display text-lg font-bold">{title}</h2>
      {action}
    </div>
  );
}

/** Stat tile: label, value (proportional figures), optional note. */
export function StatTile({
  label,
  value,
  note,
  icon: Icon,
}: {
  label: string;
  value: string;
  note?: string | undefined;
  icon?: LucideIcon | undefined;
}) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        {Icon ? <Icon aria-hidden className="size-4 text-primary" /> : null}
      </div>
      <p className="mt-2 font-display text-2xl font-extrabold tracking-tight">{value}</p>
      {note ? <p className="mt-0.5 text-xs text-muted-foreground">{note}</p> : null}
    </div>
  );
}

export function EmptyState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-card px-5 py-10 text-center">
      <p className="font-display text-lg font-bold">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{body}</p>
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function LoadingCards({ count = 3, className }: { count?: number; className?: string }) {
  return (
    <div
      className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-3", className)}
      aria-busy="true"
      aria-label="Loading"
    >
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-40 rounded-2xl" />
      ))}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-2xl border border-border bg-card p-5 text-sm">
      <p className="flex items-center gap-2 font-semibold">
        <AlertTriangle aria-hidden className="size-4 text-coral-strong" /> {message}
      </p>
      {onRetry ? (
        <Button variant="outline" size="sm" className="mt-3" onClick={onRetry}>
          <RotateCcw /> Try again
        </Button>
      ) : null}
    </div>
  );
}

const ESCROW_STYLE: Record<EscrowStatus, { icon: LucideIcon; className: string }> = {
  pending: { icon: Clock3, className: "bg-sunburst-soft text-foreground" },
  held: { icon: Lock, className: "bg-emerald-soft text-primary-strong" },
  released: { icon: CheckCircle2, className: "bg-muted text-foreground" },
  refunded: { icon: RotateCcw, className: "bg-muted text-foreground" },
  disputed: { icon: AlertTriangle, className: "bg-sunburst-soft text-foreground" },
  failed: { icon: XCircle, className: "bg-muted text-muted-foreground" },
};

export function EscrowBadge({ status }: { status: EscrowStatus }) {
  const { icon: Icon, className } = ESCROW_STYLE[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" /> {ESCROW_STATUS_LABELS[status]}
    </span>
  );
}

const TOUR_STATUS: Record<TourStatus, { label: string; icon: LucideIcon; className: string }> = {
  pending: {
    label: "Awaiting confirmation",
    icon: CircleDashed,
    className: "bg-muted text-foreground",
  },
  confirmed: {
    label: "Confirmed",
    icon: BadgeCheck,
    className: "bg-emerald-soft text-primary-strong",
  },
  completed: { label: "Completed", icon: CheckCircle2, className: "bg-muted text-foreground" },
  cancelled: { label: "Cancelled", icon: XCircle, className: "bg-muted text-muted-foreground" },
};

export function TourStatusBadge({ status }: { status: TourStatus }) {
  const { label, icon: Icon, className } = TOUR_STATUS[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        className,
      )}
    >
      <Icon aria-hidden className="size-3.5" /> {label}
    </span>
  );
}

/** Label + control + error message, wired with aria attributes. */
export function Field({
  label,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  children: (props: {
    id: string;
    "aria-invalid": boolean;
    "aria-describedby"?: string;
  }) => ReactNode;
  className?: string;
}) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-semibold">
        {label}
      </label>
      {children({
        id,
        "aria-invalid": Boolean(error),
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
      })}
      {error ? (
        <p id={`${id}-error`} className="text-xs font-medium text-coral-strong">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export const controlClass =
  "block h-10 w-full rounded-md border border-input bg-card px-3 text-sm shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[invalid=true]:border-coral-strong";

/** Native select: light, fully accessible and comfortable on phones. */
export function NativeSelect({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={cn(controlClass, "pr-8", className)} />;
}
