import { desc, isNull } from "drizzle-orm";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumContent } from "@harborline/backend/schema";
import { NjcPlusBetaConsole } from "@/components/studio/njc-plus-beta-console";
import { getStudioUser } from "@/lib/auth";
import { loadBetaOverview } from "@/lib/njc-plus-beta-admin";
import { premiumKindLabel } from "@/lib/njc-plus-contract";
import { getSiteOrigin } from "@/lib/origin";
import { siteConfig } from "@/lib/site";

export const metadata = { title: "Beta access" };

export default async function BetaAccessPage() {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  if (viewer.role !== "admin") return <div className="desk-head"><div><h1>Beta access</h1><p>Only administrators can invite people to the NJC+ beta.</p></div></div>;
  const data = await load();
  if (!data) return <><div className="desk-head"><div><h1>Beta access</h1></div></div><p className="desk-notice" data-tone="error">Beta access could not be loaded. Reload in a minute.</p></>;
  return <NjcPlusBetaConsole overview={data.overview} titles={data.titles} inviteUrl={`${getSiteOrigin()}/plus/invite`} timeZone={siteConfig.timezone} />;
}

async function load() {
  if (!hasDatabase()) return null;
  try {
    const [overview, titles] = await Promise.all([
      loadBetaOverview(),
      getDb().select({ id: premiumContent.id, title: premiumContent.title, kind: premiumContent.kind, status: premiumContent.status }).from(premiumContent)
        .where(isNull(premiumContent.archivedAt)).orderBy(desc(premiumContent.updatedAt)).limit(500),
    ]);
    return { overview, titles: titles.map((row) => ({ value: row.id, label: row.title, description: `${premiumKindLabel(row.kind)}, ${row.status}` })) };
  } catch (error) { console.error("Beta access lookup failed", error); return null; }
}
