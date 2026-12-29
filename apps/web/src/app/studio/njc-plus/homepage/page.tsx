import { asc, desc, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumAuditLogs, premiumHomepageModules } from "@harborline/backend/schema";
import { NjcPlusHomepageComposer, type PlusHomeVersion } from "@/components/studio/njc-plus-homepage";
import { getStudioUser } from "@/lib/auth";
import { plusHomeArrangement, plusHomeFingerprint, plusHomeModuleKind, plusHomeModuleKinds, type PlusHomeModule } from "@/lib/njc-plus-home-modules";
import { getNjcPlusEditorOptions } from "@/lib/njc-plus-studio-options";
import { siteConfig } from "@/lib/site";
import { loadStaffNames } from "@/lib/staff-names";
import { canPublishStory } from "@/lib/story-workflow";

export const metadata = { title: "NJC+ home page" };

export default async function NjcPlusHomepagePage() {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  if (!canPublishStory(viewer.role)) return <div className="desk-head"><div><h1>Home page</h1><p>Only people who can publish can arrange the NJC+ home page. Ask an editor, producer or administrator.</p></div></div>;
  if (!hasDatabase()) return <div className="desk-head"><div><h1>Home page</h1><p>The NJC+ library is not connected, so there is nothing to arrange.</p></div></div>;
  const [rows, logs, options, requestHeaders] = await Promise.all([
    getDb().select().from(premiumHomepageModules).orderBy(asc(premiumHomepageModules.sortOrder), asc(premiumHomepageModules.id)),
    getDb().select().from(premiumAuditLogs).where(eq(premiumAuditLogs.action, "homepage.arranged")).orderBy(desc(premiumAuditLogs.createdAt)).limit(6),
    getNjcPlusEditorOptions(),
    headers(),
  ]);
  const names = await loadStaffNames(logs.map((log) => log.actorClerkId));
  const time = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: siteConfig.timezone });
  const history = logs.flatMap((log): PlusHomeVersion[] => {
    const parsed = plusHomeArrangement.safeParse(Array.isArray(log.metadata.previous) ? log.metadata.previous.map(draft) : null);
    return parsed.success ? [{ id: log.id, by: names.get(log.actorClerkId) ?? "a former colleague", at: time.format(log.createdAt), modules: parsed.data }] : [];
  });
  return (
    <>
      <div className="desk-head"><div><h1>Home page</h1><p>Arrange what people see when they open NJC+. The preview shows published titles only.</p></div></div>
      <NjcPlusHomepageComposer
        initial={rows.map(draft)} fingerprint={plusHomeFingerprint(rows)} titles={options.content} history={history}
        previewPath={(requestHeaders.get("host") ?? "").startsWith("studio.") ? "/homepage/plus-preview" : "/studio/homepage/plus-preview"}
      />
    </>
  );
}

function draft(row: { id: string; moduleType: string; title: string; contentIds: string[]; enabled: boolean; startsAt: Date | string | null; endsAt: Date | string | null }): PlusHomeModule {
  const moduleType = plusHomeModuleKind(row.moduleType);
  const time = (value: Date | string | null) => value ? new Date(value).toISOString() : null;
  return { id: row.id, moduleType, title: row.title, contentIds: row.contentIds.slice(0, plusHomeModuleKinds[moduleType].max), enabled: row.enabled, startsAt: time(row.startsAt), endsAt: time(row.endsAt) };
}
