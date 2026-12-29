import { FinanceLedgerConsole } from "@/components/studio/finance-ledger-console";
import { getFinanceViewer } from "@/lib/finance-access";
import { loadFinanceDashboard } from "@/lib/finance";

export default async function FinanceLedgerPage() {
  const viewer = await getFinanceViewer();
  // The layout explains the restriction; no financial record is read without the capability.
  if (!viewer) return null;
  const end = new Date();
  const data = await loadFinanceDashboard({
    start: new Date(end.getFullYear() - 3, 0, 1),
    end,
    actorClerkId: viewer.id,
  });
  return (
    <div className="space-y-7">
      <header>
        <h1>
          Ledger
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Review processor settlements and record supported off-platform
          activity without silently rewriting financial history.
        </p>
      </header>
      <FinanceLedgerConsole
        entries={data.ledger.map((entry) => ({
          id: entry.id,
          source: entry.source,
          entryKind: entry.entryKind,
          revenueCategory: entry.revenueCategory,
          currency: entry.currency,
          grossAmountCents: entry.grossAmountCents,
          feeAmountCents: entry.feeAmountCents,
          taxAmountCents: entry.taxAmountCents,
          netAmountCents: entry.netAmountCents,
          status: entry.status,
          description: entry.description,
          counterparty: entry.counterparty,
          reversalOfId: entry.reversalOfId,
          occurredAt: entry.occurredAt.toISOString(),
        }))}
      />
    </div>
  );
}
