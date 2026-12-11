import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { z } from "zod";

import { ModerationPanel } from "@/components/admin/moderation-panel";
import { ReportsPanel } from "@/components/admin/reports-panel";
import { PageHeading } from "@/components/common";
import { FinancePanel } from "@/components/dashboard/finance-panel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { privateHead } from "@/lib/head";
import { dashboardPath } from "@/lib/session";

const TABS = ["reports", "moderation", "finance"] as const;

export const Route = createFileRoute("/dashboard/admin")({
  validateSearch: z.object({ tab: z.enum(TABS).optional().catch(undefined) }),
  beforeLoad: ({ context }) => {
    if (context.user.role !== "admin") throw redirect({ to: dashboardPath(context.user.role) });
  },
  head: () => privateHead("Admin"),
  component: AdminDashboard,
});

function AdminDashboard() {
  const { tab = "reports" } = Route.useSearch();
  const navigate = useNavigate({ from: "/dashboard/admin" });

  return (
    <div className="space-y-6">
      <PageHeading
        eyebrow="Admin, finance & reports"
        title="Platform overview"
        description="Trust, money and demand around the University of Embu."
      />
      <Tabs
        value={tab}
        onValueChange={(value) =>
          void navigate({ search: { tab: value as (typeof TABS)[number] }, replace: true })
        }
      >
        <TabsList>
          <TabsTrigger value="reports">Reports</TabsTrigger>
          <TabsTrigger value="moderation">Moderation</TabsTrigger>
          <TabsTrigger value="finance">Escrow ledger</TabsTrigger>
        </TabsList>
        <TabsContent value="reports" className="mt-4">
          <ReportsPanel />
        </TabsContent>
        <TabsContent value="moderation" className="mt-4">
          <ModerationPanel />
        </TabsContent>
        <TabsContent value="finance" className="mt-4">
          <FinancePanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
