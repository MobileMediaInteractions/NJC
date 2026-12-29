import { countDistinct, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { premiumContent, premiumPreviewConfigurations, premiumPreviewInvitations, premiumPreviewResponses } from "@harborline/backend/schema";
import { getStudioUser } from "@/lib/auth";
import { premiumStatusLabel } from "@/lib/njc-plus-contract";
import { plusKindName } from "@/lib/njc-plus-item";
import { canPublishStory } from "@/lib/story-workflow";

export const metadata = { title: "The Courier Cut" };

export default async function CourierCutPage() {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  if (!canPublishStory(viewer.role)) return <div className="desk-head"><div><h1>The Courier Cut</h1><p>Only people who can publish can run private screenings.</p></div></div>;
  const rows = hasDatabase() ? await getDb().select({
    id: premiumContent.id, title: premiumContent.title, kind: premiumContent.kind, status: premiumContent.status, enabled: premiumPreviewConfigurations.enabled,
    // Distinct, because joining both tables repeats each invitation once per response.
    invited: countDistinct(premiumPreviewInvitations.id), answered: countDistinct(premiumPreviewResponses.id),
  }).from(premiumPreviewConfigurations)
    .innerJoin(premiumContent, eq(premiumContent.id, premiumPreviewConfigurations.contentId))
    .leftJoin(premiumPreviewInvitations, eq(premiumPreviewInvitations.previewId, premiumPreviewConfigurations.id))
    .leftJoin(premiumPreviewResponses, eq(premiumPreviewResponses.invitationId, premiumPreviewInvitations.id))
    .groupBy(premiumPreviewConfigurations.id, premiumContent.id).orderBy(desc(premiumPreviewConfigurations.updatedAt)) : [];
  return (
    <>
      <div className="desk-head"><div><h1>The Courier Cut</h1><p>Private early screenings. Set one up from a video title’s page, then invite people and read what they thought.</p></div></div>
      {rows.length ? (
        <div className="queue"><div className="queue__table"><table>
          <thead><tr><th scope="col">Title</th><th scope="col">Screening</th><th scope="col">Invited</th><th scope="col">Answered</th></tr></thead>
          <tbody>{rows.map((row) => <tr key={row.id}><td><Link href={`/studio/njc-plus/content/${row.id}#courier-cut`}>{row.title}</Link><small>{plusKindName(row.kind)}, {premiumStatusLabel(row.status).toLowerCase()}</small></td><td>{row.enabled ? "Open" : "Closed"}</td><td>{Number(row.invited)}</td><td>{Number(row.answered)}</td></tr>)}</tbody>
        </table></div></div>
      ) : <p className="desk-none">No screenings have been set up.</p>}
    </>
  );
}
