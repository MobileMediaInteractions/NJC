import Link from "next/link";
import { hasDatabase } from "@harborline/backend/db";
import { Button } from "@/components/ui/button";
import { getStudioUser } from "@/lib/auth";
import { getNjcPlusFlags } from "@/lib/feature-flags";
import { auditLabel } from "@/lib/njc-plus-audit-labels";
import { premiumStatusLabel } from "@/lib/njc-plus-contract";
import { loadPlusDesk } from "@/lib/njc-plus-desk";
import { plusKindName } from "@/lib/njc-plus-item";
import { siteConfig } from "@/lib/site";
import { canPublishStory } from "@/lib/story-workflow";

export const metadata = { title: "NJC+ Studio" };

const shortTime = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: siteConfig.timezone });
const shortDay = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: siteConfig.timezone });

export default async function NjcPlusDesk() {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  const publisher = canPublishStory(viewer.role);
  const admin = viewer.role === "admin";
  const [flags, data] = await Promise.all([getNjcPlusFlags(), loadDesk({ admin, publisher })]);
  const open = flags[0]!.effective;
  const total = data ? Object.entries(data.counts).reduce((sum, [status, value]) => status === "archived" ? sum : sum + value, 0) : 0;
  return (
    <>
      <div className="desk-head">
        <div>
          <h1>NJC+</h1>
          <p>{open ? "NJC+ is open to everyone." : "NJC+ is open by invitation only."} {data ? `${data.counts.published ?? 0} of ${total} ${total === 1 ? "title is" : "titles are"} published.` : ""}</p>
        </div>
        <div className="desk-actions">
          <Button asChild variant="outline"><a href="/plus?preview=studio" target="_blank" rel="noreferrer">Open NJC+ with drafts</a></Button>
          {admin ? <Button asChild variant="outline"><Link href="/studio/njc-plus/games">Release a game</Link></Button> : null}
          <Button asChild><Link href="/studio/njc-plus/content/new">New title</Link></Button>
        </div>
      </div>
      {!data ? <p className="desk-notice" data-tone="error">The NJC+ library could not be reached. Nothing has been lost. Reload this page in a minute.</p> : (
        <div className="desk-grid">
          <div>
            <Section title="Waiting for review" empty={publisher ? "Nothing is waiting for a decision." : "Nothing is in review."}>{data.review.map((item) => <Row key={item.id} item={item} detail={plusKindName(item.kind)} aside={`Since ${shortDay.format(item.updatedAt)}`} />)}</Section>
            <Section title="Going out" empty="Nothing is scheduled.">{data.upcoming.map((item) => <Row key={item.id} item={item} detail={`${plusKindName(item.kind)}, ${item.status === "published" ? "published and waiting for its date" : "scheduled"}`} aside={item.at ? shortTime.format(item.at) : ""} />)}</Section>
            <Section title="Recently worked on" href="/studio/njc-plus/content" link="Whole library" empty="The library is empty. Add the first title to begin.">{data.recent.map((item) => <Row key={item.id} item={item} detail={`${plusKindName(item.kind)}, ${premiumStatusLabel(item.status).toLowerCase()}`} aside={shortDay.format(item.updatedAt)} />)}</Section>
          </div>
          <aside>
            {data.beta ? (
              <Section title="Beta testers" href="/studio/njc-plus/beta" link="Manage" empty="">
                <li><strong>Places in use</strong><span>{data.beta.used} of {data.beta.limit}</span></li>
                <li><strong>Unused keys</strong><span>{data.beta.unusedKeys}</span></li>
              </Section>
            ) : null}
            {publisher ? (
              <Section title="Comments" href="/studio/njc-plus/comments" link="Open" empty="">
                <li><strong>Waiting to be read</strong><span>{data.pendingComments}</span></li>
                <li><strong>Open reports</strong><span>{data.openReports}</span></li>
              </Section>
            ) : null}
            {data.leaving.length ? <Section title="Leaving soon" empty="">{data.leaving.map((item) => <Row key={item.id} item={item} detail={plusKindName(item.kind)} aside={item.availableUntil ? shortDay.format(item.availableUntil) : ""} />)}</Section> : null}
            {data.unpictured.length ? <Section title="Published without a picture" empty="">{data.unpictured.map((item) => <Row key={item.id} item={item} detail={plusKindName(item.kind)} aside="" />)}</Section> : null}
            {publisher && data.activity.length ? <Section title="Latest changes" href={["admin", "editor"].includes(viewer.role) ? "/studio/njc-plus/audit" : undefined} link="All history" empty="">{data.activity.map((entry) => <li key={entry.id}><Link href={`/studio/njc-plus/content/${entry.contentId}`}>{entry.title}</Link><span>{shortDay.format(entry.at)}</span><span>{auditLabel(entry.action)}, {entry.actor}</span></li>)}</Section> : null}
          </aside>
        </div>
      )}
    </>
  );
}

async function loadDesk(viewer: { admin: boolean; publisher: boolean }) {
  if (!hasDatabase()) return null;
  try { return await loadPlusDesk(viewer); }
  catch (error) { console.error("NJC+ desk could not be loaded", { name: error instanceof Error ? error.name : "unknown" }); return null; }
}
function Section({ title, href, link, empty, children }: { title: string; href?: string; link?: string; empty: string; children: React.ReactNode }) {
  const filled = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return <section className="desk-section"><header><h2>{title}</h2>{href && link ? <Link href={href}>{link}</Link> : null}</header>{filled ? <ul className="desk-list">{children}</ul> : <p className="desk-none">{empty}</p>}</section>;
}
function Row({ item, detail, aside }: { item: { id: string; title: string }; detail: string; aside: string }) {
  return <li><Link href={`/studio/njc-plus/content/${item.id}`}>{item.title}</Link><span>{aside}</span><span>{detail}</span></li>;
}
