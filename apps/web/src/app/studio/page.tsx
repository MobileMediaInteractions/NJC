import { and, asc, count, desc, eq, gte, inArray, ne } from "drizzle-orm";
import Link from "next/link";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { liveEvents, newsTips, premiumContent, stories } from "@harborline/backend/schema";
import { StudioGate } from "@/components/studio/studio-gate";
import { StudioShell } from "@/components/studio/studio-shell";
import { Button } from "@/components/ui/button";
import { getAudienceSummary } from "@/lib/audience";
import { getStudioUser } from "@/lib/auth";
import { canViewNewsTips } from "@/lib/newsroom-tips";
import { siteConfig } from "@/lib/site";
import { canPublishStory } from "@/lib/story-workflow";
import type { StudioUser } from "@/lib/types";

export default async function StudioDashboard() {
  const viewer = await getStudioUser();
  if (!viewer) return <StudioGate><></></StudioGate>;
  const publisher = canPublishStory(viewer.role);
  const data = await getDashboardData(viewer);
  const today = new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: siteConfig.timezone }).format(new Date());

  return (
    <StudioShell viewer={viewer}>
      <div className="desk-head">
        <div>
          <h1>{today}</h1>
          {data ? <p>{summary(data, publisher)}</p> : null}
        </div>
        <div className="desk-actions">
          <Button asChild variant="outline"><Link href="/studio/media">Media library</Link></Button>
          {publisher ? <Button asChild variant="outline"><Link href="/studio/homepage">Arrange the homepage</Link></Button> : null}
        </div>
      </div>

      {!data ? (
        <p className="desk-notice" data-tone="error">The newsroom database could not be reached, so today’s work cannot be listed. Nothing has been lost. Reload this page in a minute.</p>
      ) : (
        <div className="desk-grid">
          <div>
            {publisher ? (
              <Section title="Waiting for your decision" href="/studio/stories" link="All stories" empty="No stories are waiting for review.">
                {data.review.map((story) => <Row key={story.id} href={`/studio/stories/${story.id}`} title={story.headline} aside={when(story.updatedAt)} detail={`${story.authorSnapshot?.name ?? "No author"}, ${story.categoryLabel}`} />)}
              </Section>
            ) : null}
            <Section title="Your stories in progress" href="/studio/stories" link={publisher ? undefined : "All stories"} empty="You have no drafts. Start one with New story.">
              {data.mine.map((story) => <Row key={story.id} href={`/studio/stories/${story.id}/edit`} title={story.headline} aside={when(story.updatedAt)} detail={`${story.status === "review" ? "Submitted" : "Draft"}, ${story.categoryLabel}`} />)}
            </Section>
            {publisher ? (
              <Section title="Also in progress" empty="Nobody else has a draft open.">
                {data.others.map((story) => <Row key={story.id} href={`/studio/stories/${story.id}`} title={story.headline} aside={when(story.updatedAt)} detail={`${story.authorSnapshot?.name ?? "No author"}, ${story.categoryLabel}`} />)}
              </Section>
            ) : null}
            <Section title="Published today" empty="Nothing has been published yet today.">
              {data.published.map((story) => <Row key={story.id} href={`/studio/stories/${story.id}`} title={story.headline} aside={story.publishedAt ? time(story.publishedAt) : ""} detail={`${story.authorSnapshot?.name ?? "Courier Newsroom"}, ${story.categoryLabel}`} />)}
            </Section>
          </div>
          <aside>
            <Section title="Live desk" href={viewer.role === "contributor" ? undefined : "/studio/live"} link="Open" empty="No live coverage is running or scheduled.">
              {data.live.map((event) => <Row key={event.id} href="/studio/live" title={event.title} aside={event.status === "scheduled" && event.scheduledAt ? when(event.scheduledAt) : event.status === "live" ? "Live" : event.status === "paused" ? "Paused" : ""} />)}
            </Section>
            <Section title="Next to publish" empty="No stories are scheduled.">
              {data.scheduled.map((story) => <Row key={story.id} href={`/studio/stories/${story.id}`} title={story.headline} aside={story.scheduledAt ? when(story.scheduledAt) : "No time set"} />)}
            </Section>
            {data.tips !== null ? (
              <Section title="News tips" href="/studio/tips" link="Open" empty="No new tips.">
                {data.tips ? <Row href="/studio/tips" title={`${data.tips} new ${data.tips === 1 ? "tip" : "tips"} to read`} aside="" /> : null}
              </Section>
            ) : null}
            {publisher ? (
              <Section title="NJC+" href="/studio/njc-plus" link="Open" empty="No NJC+ titles are in production.">
                {data.premium.map((title) => <Row key={title.id} href={`/studio/njc-plus/content/${title.id}`} title={title.title} aside={title.status === "review" ? "In review" : title.status === "scheduled" ? "Scheduled" : "Draft"} />)}
              </Section>
            ) : null}
            {data.readers !== null ? (
              <Section title="Readers" href="/studio/analytics" link="Analytics" empty="">
                <li><strong>{new Intl.NumberFormat("en-US").format(data.readers)}</strong><span>visited in 24 hours</span><span>Counts only people who allowed measurement.</span></li>
              </Section>
            ) : null}
          </aside>
        </div>
      )}
    </StudioShell>
  );
}

function Section({ title, href, link, empty, children }: { title: string; href?: string; link?: string; empty: string; children: React.ReactNode }) {
  const filled = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return (
    <section className="desk-section">
      <header><h2>{title}</h2>{href && link ? <Link href={href}>{link}</Link> : null}</header>
      {filled ? <ul className="desk-list">{children}</ul> : <p className="desk-none">{empty}</p>}
    </section>
  );
}

function Row({ href, title, aside, detail }: { href: string; title: string; aside: string; detail?: string }) {
  return <li><Link href={href}>{title}</Link><span>{aside}</span>{detail ? <span>{detail}</span> : null}</li>;
}

const time = (value: Date) => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone: siteConfig.timezone }).format(value);
function when(value: Date) {
  const day = (date: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: siteConfig.timezone }).format(date);
  return day(value) === day(new Date()) ? time(value) : new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: siteConfig.timezone }).format(value);
}

type Dashboard = NonNullable<Awaited<ReturnType<typeof getDashboardData>>>;
function summary(data: Dashboard, publisher: boolean) {
  const parts = [
    publisher ? `${data.review.length || "No"} ${data.review.length === 1 ? "story" : "stories"} to review` : `${data.mine.length || "No"} ${data.mine.length === 1 ? "story" : "stories"} in progress`,
    `${data.scheduled.length || "none"} scheduled`,
    `${data.published.length || "none"} published today`,
  ];
  return `${parts.join(", ")}.`;
}

function startOfPublicationDay(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: siteConfig.timezone, hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }).formatToParts(now).map((part) => [part.type, Number(part.value)]));
  return new Date(now.getTime() - ((parts.hour! * 60 + parts.minute!) * 60 + parts.second!) * 1000);
}

async function getDashboardData(viewer: StudioUser) {
  if (!hasDatabase()) return null;
  const db = getDb();
  const fields = { id: stories.id, headline: stories.headline, categoryLabel: stories.categoryLabel, status: stories.status, authorSnapshot: stories.authorSnapshot, updatedAt: stories.updatedAt, publishedAt: stories.publishedAt, scheduledAt: stories.scheduledAt };
  const working = ["idea", "assigned", "draft"] as const;
  const publisher = canPublishStory(viewer.role);
  try {
    const [review, mine, others, published, scheduled, live, tips, premium, readers] = await Promise.all([
      publisher ? db.select(fields).from(stories).where(eq(stories.status, "review")).orderBy(asc(stories.updatedAt)).limit(12) : [],
      viewer.databaseId ? db.select(fields).from(stories).where(and(eq(stories.authorId, viewer.databaseId), inArray(stories.status, [...working, "review"]))).orderBy(desc(stories.updatedAt)).limit(8) : [],
      publisher && viewer.databaseId ? db.select(fields).from(stories).where(and(ne(stories.authorId, viewer.databaseId), inArray(stories.status, [...working]))).orderBy(desc(stories.updatedAt)).limit(8) : [],
      db.select(fields).from(stories).where(and(eq(stories.status, "published"), gte(stories.publishedAt, startOfPublicationDay()))).orderBy(desc(stories.publishedAt)).limit(10),
      db.select(fields).from(stories).where(eq(stories.status, "scheduled")).orderBy(asc(stories.scheduledAt)).limit(6),
      db.select({ id: liveEvents.id, title: liveEvents.title, status: liveEvents.status, scheduledAt: liveEvents.scheduledAt }).from(liveEvents).where(inArray(liveEvents.status, ["live", "paused", "scheduled"])).orderBy(asc(liveEvents.scheduledAt)).limit(4),
      canViewNewsTips(viewer.role) ? db.select({ value: count() }).from(newsTips).where(eq(newsTips.status, "new")).then(([row]) => Number(row?.value ?? 0)) : null,
      publisher ? db.select({ id: premiumContent.id, title: premiumContent.title, status: premiumContent.status }).from(premiumContent).where(inArray(premiumContent.status, ["draft", "review", "scheduled"])).orderBy(desc(premiumContent.updatedAt)).limit(4) : [],
      getAudienceSummary().then((audience) => audience.totals.active24h).catch(() => null),
    ]);
    return { review, mine, others, published, scheduled, live, tips, premium, readers };
  } catch (error) {
    console.error("Studio dashboard lookup failed", error);
    return null;
  }
}
