import { createFileRoute, Link, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { Building2, Loader2, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { controlClass, Field } from "@/components/common";
import { Button } from "@/components/ui/button";
import { ApiRequestError, apiFetch, errorMessage } from "@/lib/api-client";
import type { SessionUser } from "@/lib/domain";
import { privateHead } from "@/lib/head";
import { dashboardPath, safeRedirect } from "@/lib/session";
import { useHydrated } from "@/lib/use-hydrated";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_public/register")({
  validateSearch: z.object({
    role: z.enum(["tenant", "landlord"]).optional().catch(undefined),
    redirect: z.string().max(500).optional().catch(undefined),
  }),
  beforeLoad: ({ context }) => {
    if (context.user) throw redirect({ to: dashboardPath(context.user.role) });
  },
  head: () => privateHead("Create an account"),
  component: RegisterPage,
});

const ROLE_OPTIONS = [
  { value: "tenant", label: "I'm looking for a house", icon: Search },
  { value: "landlord", label: "I'm a landlord", icon: Building2 },
] as const;

function RegisterPage() {
  const search = Route.useSearch();
  const router = useRouter();
  const navigate = useNavigate();
  const [role, setRole] = useState<"tenant" | "landlord">(search.role ?? "tenant");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const hydrated = useHydrated();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    setErrors({});
    setMessage(null);
    try {
      const { user } = await apiFetch<{ user: SessionUser }>("/api/auth/register", {
        json: {
          fullName: form.get("fullName"),
          phone: form.get("phone"),
          email: form.get("email"),
          password: form.get("password"),
          role,
        },
      });
      await router.invalidate();
      const target = safeRedirect(search.redirect);
      if (target) router.history.push(target);
      else await navigate({ to: dashboardPath(user.role) });
    } catch (error) {
      if (error instanceof ApiRequestError && error.fields) setErrors(error.fields);
      setMessage(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Create your account</h1>
      <p className="mt-1 text-sm text-muted-foreground">Free for house hunters and landlords.</p>
      <form
        onSubmit={submit}
        method="post"
        className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-5"
        noValidate
      >
        <fieldset>
          <legend className="text-sm font-semibold">Account type</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {ROLE_OPTIONS.map(({ value, label, icon: Icon }) => (
              <label
                key={value}
                className={cn(
                  "flex cursor-pointer flex-col items-start gap-2 rounded-lg border p-3 text-sm font-semibold",
                  role === value
                    ? "border-primary bg-emerald-soft text-primary-strong"
                    : "border-border",
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={value}
                  checked={role === value}
                  onChange={() => setRole(value)}
                  className="sr-only"
                />
                <Icon aria-hidden className="size-5" /> {label}
              </label>
            ))}
          </div>
        </fieldset>
        {message ? (
          <p
            role="alert"
            className="rounded-md bg-coral-soft p-3 text-sm font-medium text-coral-strong"
          >
            {message}
          </p>
        ) : null}
        <Field label="Full name" error={errors["fullName"]}>
          {(a11y) => (
            <input
              {...a11y}
              name="fullName"
              autoComplete="name"
              required
              className={controlClass}
            />
          )}
        </Field>
        <Field label="Mobile number" error={errors["phone"]} hint="Used to log in and for M-Pesa.">
          {(a11y) => (
            <input
              {...a11y}
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              placeholder="0712 345 678"
              className={controlClass}
            />
          )}
        </Field>
        <Field label="Email (optional)" error={errors["email"]}>
          {(a11y) => (
            <input
              {...a11y}
              name="email"
              type="email"
              autoComplete="email"
              className={controlClass}
            />
          )}
        </Field>
        <Field label="Password" error={errors["password"]} hint="At least 8 characters.">
          {(a11y) => (
            <input
              {...a11y}
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              className={controlClass}
            />
          )}
        </Field>
        <Button
          type="submit"
          variant="cta"
          className="h-11 w-full"
          disabled={submitting || !hydrated}
        >
          {submitting ? <Loader2 className="animate-spin" /> : null} Create account
        </Button>
        {role === "landlord" ? (
          <p className="text-xs text-muted-foreground">
            New landlords' listings are checked by an admin before going live. Once you're verified,
            listings publish instantly with a trust badge.
          </p>
        ) : null}
      </form>
      <p className="mt-4 text-center text-sm">
        Already have an account?{" "}
        <Link
          to="/login"
          search={search.redirect ? { redirect: search.redirect } : {}}
          className="font-semibold text-primary-strong underline underline-offset-4"
        >
          Log in
        </Link>
      </p>
    </div>
  );
}
