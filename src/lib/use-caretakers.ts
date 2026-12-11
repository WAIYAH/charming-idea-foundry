import { useQuery } from "@tanstack/react-query";

import { apiFetch } from "./api-client";
import type { CaretakerView } from "./domain";

/** The landlord's caretakers (only fetched for landlords). */
export function useCaretakers(enabled: boolean) {
  return useQuery({
    queryKey: ["caretakers"],
    queryFn: () => apiFetch<{ items: CaretakerView[] }>("/api/caretakers").then((r) => r.items),
    enabled,
  });
}
