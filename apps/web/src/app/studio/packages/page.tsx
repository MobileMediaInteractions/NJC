import { count, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { storyPackageItems, storyPackages } from "@harborline/backend/schema";
import { StudioGate } from "@/components/studio/studio-gate";
import { StudioShell } from "@/components/studio/studio-shell";
import { Button } from "@/components/ui/button";
import { getStudioUser } from "@/lib/auth";
import { siteConfig } from "@/lib/site";
import { canPublishStory } from "@/lib/story-workflow";

export const metadata = { title: "Story packages" };
const statusLabel: Record<string, string> = { draft: "Draft", published: "Published", archived: "Archived" };

export default async function PackagesPage() {
  const viewer = await getStudioUser();
  if (!viewer) return <StudioGate><></></StudioGate>;
  if (!canPublishStory(viewer.role)) return <StudioShell viewer={viewer}><div className="desk-head"><div><h1>Story packages</h1><p>Only people who can publish stories can manage packages.</p></div></div></StudioShell>;
  const rows = await loadPackages();
  return (
    <StudioShell viewer={viewer}>
      <div className="desk-head">
        <div><h1>Story packages</h1><p>Keep every report, video, audio piece and live page about one subject together. Each story in a published package links to the others.</p></div>
        <Button asChild><Link href="/studio/packages/new">New package</Link></Button>
      </div>
      {rows === null ? <p className="desk-notice" data-tone="error">The package list could not be loaded. Reload in a minute.</p> : (
        <section className="desk-section">
          {rows.length ? <ul className="desk-list">{rows.map((row) => (
            <li key={row.id}><Link href={`/studio/packages/${row.id}`}>{row.title}</Link><span>{statusLabel[row.status]}</span><span>{row.pieces} {row.pieces === 1 ? "piece" : "pieces"}, updated {new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: siteConfig.timezone }).format(row.updatedAt)}</span></li>
          ))}</ul> : <p className="desk-none">No packages yet. Create one when a subject has more than one story.</p>}
        </section>
      )}
    </StudioShell>
  );
}

async function loadPackages() {
  if (!hasDatabase()) return null;
  try {
    return await getDb().select({ id: storyPackages.id, title: storyPackages.title, status: storyPackages.status, updatedAt: storyPackages.updatedAt, pieces: count(storyPackageItems.id) })
      .from(storyPackages).leftJoin(storyPackageItems, eq(storyPackageItems.packageId, storyPackages.id)).groupBy(storyPackages.id).orderBy(desc(storyPackages.updatedAt)).limit(200);
  } catch (error) { console.error("Story packages lookup failed", error); return null; }
}
