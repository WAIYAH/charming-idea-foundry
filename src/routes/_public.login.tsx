import { createFileRoute, Link, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { Loader2, LogIn } from "lucide-react";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { controlClass, Field } from "@/components/common";
import { Button } from "@/components/ui/button";
import { ApiRequestError, apiFetch, errorMessage } from "@/lib/api-client";
import type { SessionUser } from "@/lib/domain";
import { privateHead } from "@/lib/head";
import { dashboardPath, safeRedirect } from "@/lib/session";
import { useHydrated } from "@/lib/use-hydrated";

export const Route = createFileRoute("/_public/login")({
  validateSearch: z.object({ redirect: z.string().max(500).optional().catch(undefined) }),
  beforeLoad: ({ context }) => {
    if (context.user) throw redirect({ to: dashboardPath(context.user.role) });
  },
  head: () => privateHead("Log in"),
  component: LoginPage,
});

function LoginPage() {
  const { redirect: redirectTo } = Route.useSearch();
  const router = useRouter();
  const navigate = useNavigate();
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
      const { user } = await apiFetch<{ user: SessionUser }>("/api/auth/login", {
        json: { identifier: form.get("identifier"), password: form.get("password") },
      });
      await router.invalidate();
      const target = safeRedirect(redirectTo);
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
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Welcome back</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Log in with the phone number or email you signed up with.
      </p>
      <form
        onSubmit={submit}
        method="post"
        className="mt-6 space-y-4 rounded-2xl border border-border bg-card p-5"
        noValidate
      >
        {message ? (
          <p
            role="alert"
            className="rounded-md bg-coral-soft p-3 text-sm font-medium text-coral-strong"
          >
            {message}
          </p>
        ) : null}
        <Field label="Phone number or email" error={errors["identifier"]}>
          {(a11y) => (
            <input
              {...a11y}
              name="identifier"
              autoComplete="username"
              required
              placeholder="0712 345 678"
              className={controlClass}
            />
          )}
        </Field>
        <Field label="Password" error={errors["password"]}>
          {(a11y) => (
            <input
              {...a11y}
              name="password"
              type="password"
              autoComplete="current-password"
              required
              className={controlClass}
            />
          )}
        </Field>
        <Button type="submit" className="h-11 w-full" disabled={submitting || !hydrated}>
          {submitting ? <Loader2 className="animate-spin" /> : <LogIn />} Log in
        </Button>
      </form>
      <p className="mt-4 text-center text-sm">
        New here?{" "}
        <Link
          to="/register"
          search={redirectTo ? { redirect: redirectTo } : {}}
          className="font-semibold text-primary-strong underline underline-offset-4"
        >
          Create an account
        </Link>
      </p>
    </div>
  );
}
