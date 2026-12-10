import { useQuery } from "@tanstack/react-query";
import { Banknote, Lock, RotateCcw, TriangleAlert } from "lucide-react";

import { ErrorState, EscrowBadge, LoadingCards, StatTile } from "@/components/common";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { apiFetch, errorMessage } from "@/lib/api-client";
import type { FinanceSummary } from "@/lib/domain";
import { formatDate, formatKes } from "@/lib/format";

/** Money & payouts: landlord earnings or the platform-wide escrow ledger for admins. */
export function FinancePanel() {
  const query = useQuery({
    queryKey: ["finance"],
    queryFn: () => apiFetch<FinanceSummary>("/api/finance/summary"),
  });
  if (query.isPending) return <LoadingCards count={4} className="lg:grid-cols-4" />;
  if (query.isError)
    return <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />;

  const { totals, transactions, scope } = query.data;
  const platform = scope === "platform";
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="Held in escrow"
          value={formatKes(totals.held)}
          note="Released after tours"
          icon={Lock}
        />
        <StatTile
          label={platform ? "Platform revenue" : "Released to you"}
          value={formatKes(platform ? totals.platformRevenueKes : totals.netEarnedKes)}
          note={platform ? "Fees on released payments" : "After the platform fee"}
          icon={Banknote}
        />
        <StatTile
          label="Under dispute"
          value={formatKes(totals.disputed)}
          note="Awaiting admin decision"
          icon={TriangleAlert}
        />
        <StatTile
          label="Refunded"
          value={formatKes(totals.refunded)}
          note="Returned to house hunters"
          icon={RotateCcw}
        />
      </div>
      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <Table>
          <TableCaption className="pb-3">
            Viewing fees, latest first. Payouts and refunds are settled by M-Pesa outside the app
            for now.
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Updated</TableHead>
              <TableHead>Home</TableHead>
              <TableHead>{platform ? "Tenant → Landlord" : "House hunter"}</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Fee</TableHead>
              <TableHead className="text-right">{platform ? "Platform" : "You get"}</TableHead>
              <TableHead>M-Pesa receipt</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {transactions.map((tx) => (
              <TableRow key={tx.id}>
                <TableCell className="whitespace-nowrap">{formatDate(tx.updatedAt)}</TableCell>
                <TableCell className="max-w-56 truncate">{tx.propertyTitle}</TableCell>
                <TableCell className="whitespace-nowrap">
                  {platform ? `${tx.tenantName} → ${tx.landlordName}` : tx.tenantName}
                </TableCell>
                <TableCell>
                  <EscrowBadge status={tx.status} />
                </TableCell>
                <TableCell className="text-right">{formatKes(tx.amountKes)}</TableCell>
                <TableCell className="text-right">
                  {formatKes(platform ? tx.platformFeeKes : tx.netPayoutKes)}
                </TableCell>
                <TableCell className="font-mono text-xs">{tx.mpesaReceipt ?? "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
