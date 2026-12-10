import { createFileRoute, redirect } from "@tanstack/react-router";

import { dashboardPath } from "@/lib/session";

/** /dashboard sends each person to the dashboard for their role. */
export const Route = createFileRoute("/dashboard/")({
  beforeLoad: ({ context }) => {
    throw redirect({ to: dashboardPath(context.user.role), replace: true });
  },
});
