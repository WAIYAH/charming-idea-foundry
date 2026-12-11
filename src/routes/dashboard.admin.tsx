import { createFileRoute, redirect } from "@tanstack/react-router";
import { z } from "zod";

import { ModerationPanel } from "@/components/admin/moderation-panel";
import { ReportsPanel } from "@/components/admin/reports-panel";
import { PageHeading } from "@/components/common";
import { FinancePanel } from "@/components/dashboard/finance-panel";
import { ADMIN_SECTIONS, type AdminSection } from "@/lib/dashboard-sections";
import { privateHead } from "@/lib/head";
import { dashboardPath } from "@/lib/session";

export const Route = createFileRoute("/dashboard/admin")({
  validateSearch: z.object({ tab: z.enum(ADMIN_SECTIONS).optional().catch(undefined) }),
  beforeLoad: ({ context }) => {
    if (context.user.role !== "admin") throw redirect({ to: dashboardPath(context.user.role) });
  },
  head: () => privateHead("Admin"),
  component: AdminDashboard,
});

const HEADINGS: Record<AdminSection, { title: string; body: string }> = {
  overview: {
    title: "Platform overview",
    body: "Trust, money and demand around the University of Embu.",
  },
  disputes: {
    title: "Fee disputes",
    body: "Viewing fees a house hunter disputed after a tour. Release or refund each one.",
  },
  verify: {
    title: "Verify accounts",
    body: "Landlords and caretakers waiting for an ID or ownership check.",
  },
  review: {
    title: "Listing review",
    body: "Listings from unverified landlords wait here before going live.",
  },
  reported: {
    title: "Reported listings",
    body: "Listings house hunters flagged as fake, a scam, already taken or wrongly priced.",
  },
  ledger: {
    title: "Escrow ledger",
    body: "Every viewing fee held, released or refunded, with platform revenue.",
  },
};

function AdminDashboard() {
  const { tab: section = "overview" } = Route.useSearch();
  const heading = HEADINGS[section];

  return (
    <div className="space-y-6">
      <PageHeading title={heading.title} description={heading.body} />
      {section === "overview" ? (
        <ReportsPanel />
      ) : section === "ledger" ? (
        <FinancePanel />
      ) : (
        <ModerationPanel section={section} />
      )}
    </div>
  );
}
