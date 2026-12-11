import { useNavigate, useRouteContext, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "sonner";

import { apiFetch, errorMessage } from "./api-client";
import type { Role, SessionUser } from "./domain";

/** The signed-in user, loaded by the root route on the server and on navigation. */
export function useSessionUser(): SessionUser | null {
  return useRouteContext({ from: "__root__", select: (context) => context.user });
}

export function dashboardPath(
  role: Role,
): "/dashboard/tenant" | "/dashboard/landlord" | "/dashboard/admin" {
  if (role === "tenant") return "/dashboard/tenant";
  if (role === "admin") return "/dashboard/admin";
  return "/dashboard/landlord";
}

/** Only same-site paths are allowed as post-login redirects (no open redirects). */
export function safeRedirect(target: string | undefined): string | undefined {
  return target && target.startsWith("/") && !target.startsWith("//") ? target : undefined;
}

export function useLogout() {
  const router = useRouter();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch (error) {
      toast.error(errorMessage(error));
      return;
    }
    queryClient.clear();
    await router.invalidate();
    await navigate({ to: "/" });
    toast.success("You're logged out.");
  }, [navigate, queryClient, router]);
}
