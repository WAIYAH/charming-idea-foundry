import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useCallback, useMemo } from "react";
import { toast } from "sonner";

import { apiFetch, errorMessage } from "./api-client";
import type { PropertySummary } from "./domain";
import { useSessionUser } from "./session";

/** Saved-crib ids for the signed-in tenant, plus a toggle that works from any listing card. */
export function useSavedCribs() {
  const user = useSessionUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isTenant = user?.role === "tenant";

  const { data } = useQuery({
    queryKey: ["saved"],
    queryFn: () => apiFetch<{ items: PropertySummary[] }>("/api/saved"),
    enabled: isTenant,
    staleTime: 60_000,
  });
  const savedIds = useMemo(() => new Set(data?.items.map((p) => p.id)), [data]);

  const mutation = useMutation({
    mutationFn: ({ id, save }: { id: string; save: boolean }) =>
      apiFetch(`/api/saved/${id}`, { method: save ? "PUT" : "DELETE" }),
    onSuccess: (_data, { save }) => {
      toast.success(save ? "Saved to your cribs." : "Removed from saved cribs.");
      void queryClient.invalidateQueries({ queryKey: ["saved"] });
      void queryClient.invalidateQueries({ queryKey: ["tenant-overview"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const toggle = useCallback(
    (id: string) => {
      if (!isTenant) {
        toast("Log in as a house hunter to save cribs.", {
          action: { label: "Log in", onClick: () => void navigate({ to: "/login" }) },
        });
        return;
      }
      mutation.mutate({ id, save: !savedIds.has(id) });
    },
    [isTenant, mutation, navigate, savedIds],
  );

  return { savedIds, toggle };
}
