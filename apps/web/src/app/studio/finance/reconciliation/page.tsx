import { FinanceReconciliationConsole } from "@/components/studio/finance-reconciliation-console";
import { getFinanceViewer } from "@/lib/finance-access";
import { loadFinanceDashboard } from "@/lib/finance";

export default async function FinanceReconciliationPage() {
  const viewer = await getFinanceViewer();
  // The layout explains the restriction; no financial record is read without the capability.
  if (!viewer) return null;
  const end = new Date();
  const data = await loadFinanceDashboard({
    start: new Date(end.getFullYear() - 1, 0, 1),
    end,
    actorClerkId: viewer.id,
  });
  return (
    <div className="space-y-7">
      <header>
        <h1>
          Reconciliation
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Synchronize the processor evidence, freeze period snapshots and
          record independent review without erasing prior versions.
        </p>
      </header>
      <FinanceReconciliationConsole
        stripeConfigured={data.configured.stripe}
        events={data.reconciliation.recentEvents.map((event) => ({
          id: event.id,
          eventType: event.eventType,
          status: event.status,
          attempts: event.attemptCount,
          lastError: event.lastErrorCode,
          receivedAt: event.receivedAt.toISOString(),
          processedAt: event.processedAt?.toISOString() ?? null,
        }))}
        closes={data.reconciliation.closes.map((close) => ({
          id: close.id,
          periodType: close.periodType,
          periodStart: close.periodStart.toISOString(),
          periodEnd: close.periodEnd.toISOString(),
          version: close.version,
          status: close.status,
          reconciliationStatus: close.reconciliationStatus,
          notes: close.notes,
          closedByClerkId: close.closedByClerkId,
          reviewedByClerkId: close.reviewedByClerkId,
          reviewedAt: close.reviewedAt?.toISOString() ?? null,
        }))}
      />
    </div>
  );
}
