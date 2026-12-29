import Image from "next/image";
import Link from "next/link";
import type { LiveCoverageDetail, LiveCoverageEvent, LiveSnapshot, Story } from "@harborline/contracts";
import { LiveCoverageTimeline } from "@/components/live-coverage-timeline";
import { ContinuePlaying, MediaStage, type SiteMedia } from "@/components/media/site-player";
import { SiteNotificationControl } from "@/components/site-notification-control";
import { StoryItem, StoryLine, storyHref } from "@/components/site-v3/story-parts";
import { hasEditorialImage } from "@/lib/home-composition";

function mediaFor(story: Story): SiteMedia {
  return { id: `story:${story.id}:video`, kind: "video", src: story.videoUrl!, title: story.headline, href: storyHref(story), poster: hasEditorialImage(story) ? story.image : null, captionsUrl: story.presentation?.videoCaptionsUrl };
}

function when(value: string | null, timeZone: string) {
  return value ? new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit", timeZone }).format(new Date(value)) : "Time to be announced";
}

function liveMedia(live: LiveSnapshot): SiteMedia | null {
  return live.isLive && live.streamUrl ? { id: "live-channel", kind: "video", src: live.streamUrl, title: live.title, href: "/live", live: true } : null;
}

export function WatchV3({ live, events, stories, timeZone }: { live: LiveSnapshot; events: LiveCoverageEvent[]; stories: Story[]; timeZone: string }) {
  const channel = liveMedia(live);
  const [first, ...others] = stories;
  const playlist = channel ? stories : others;
  const bySection = new Map<string, Story[]>();
  for (const story of playlist.slice(4)) bySection.set(story.categoryLabel, [...(bySection.get(story.categoryLabel) ?? []), story]);
  const upcoming = events.filter((event) => event.status === "scheduled").slice(0, 3);

  return (
    <div className="v3-screen">
      <div className="v3-page">
        <h1 className={channel || first ? "sr-only" : undefined}>Watch</h1>
        {channel || first ? (
          <section className="v3-screen__lead" aria-label={channel ? "Live now" : "Latest video"}>
            <MediaStage priority item={channel ?? mediaFor(first!)} next={channel ? null : others[0] ? mediaFor(others[0]) : null} />
            <div>
              {channel ? <><p className="v3-line"><strong className="v3-state v3-state--urgent">Live now</strong></p><h2>{live.title}</h2><Link href="/live">Open live coverage</Link></> : <><h2><Link href={storyHref(first!)}>{first!.headline}</Link></h2>{first!.dek ? <p>{first!.dek}</p> : null}<StoryLine story={first!} /></>}
            </div>
          </section>
        ) : (
          <div className="v3-screen__none"><p>No video is published right now. Reports with video appear here as soon as the newsroom releases them.</p><Link href="/latest">Read the latest news</Link></div>
        )}
        <ContinuePlaying kind="video" heading="Continue watching" />
        {playlist.length ? <section aria-labelledby="v3-watch-latest"><h2 id="v3-watch-latest" className="v3-screen__heading">Latest video</h2><div className="v3-screen__grid">{playlist.slice(0, 4).map((story) => <StoryItem key={story.id} story={story} image="wide" sizes="(max-width: 700px) 100vw, 40vw" dek={!hasEditorialImage(story)} />)}</div></section> : null}
        {[...bySection].map(([label, items]) => <section key={label} aria-label={label}><h2 className="v3-screen__heading">{label}</h2><div className="v3-screen__grid">{items.slice(0, 4).map((story) => <StoryItem key={story.id} story={story} image="wide" section={false} sizes="(max-width: 700px) 100vw, 40vw" />)}</div></section>)}
        {upcoming.length ? <Schedule events={upcoming} timeZone={timeZone} heading="Coming up live" /> : null}
      </div>
    </div>
  );
}

function Schedule({ events, timeZone, heading }: { events: LiveCoverageEvent[]; timeZone: string; heading: string }) {
  return (
    <section className="v3-schedule" aria-label={heading}>
      <h2 className="v3-screen__heading">{heading}</h2>
      <ol>{events.map((event) => <li key={event.id}><p>{event.scheduledAt ? <time dateTime={event.scheduledAt}>{when(event.scheduledAt, timeZone)}</time> : when(null, timeZone)}</p><h3><Link href={`/live/${event.slug}`}>{event.title}</Link></h3>{event.location ? <p>{event.location}</p> : null}</li>)}</ol>
    </section>
  );
}

export function LiveIndexV3({ live, events, timeZone }: { live: LiveSnapshot; events: LiveCoverageEvent[]; timeZone: string }) {
  const channel = liveMedia(live);
  const active = events.filter((event) => event.status === "live" || event.status === "paused");
  const upcoming = events.filter((event) => event.status === "scheduled");
  const past = events.filter((event) => event.status === "ended" || event.status === "archived");
  return (
    <div className="v3-screen">
      <div className="v3-page">
        <h1 className={active.length || channel ? "sr-only" : undefined}>Live</h1>
        {channel && !active.length ? <section className="v3-screen__lead" aria-label="Live now"><MediaStage priority item={channel} /><div><p className="v3-line"><strong className="v3-state v3-state--urgent">Live now</strong></p><h2>{live.title}</h2></div></section> : null}
        {active.map((event) => (
          <article key={event.id} className={`v3-live-card${event.heroImageUrl ? "" : " v3-live-card--type"}`}>
            {event.heroImageUrl ? <div className="v3-image v3-image--wide"><Image src={event.heroImageUrl} alt={event.heroImageAlt ?? ""} fill priority sizes="(max-width: 900px) 100vw, 55vw" /></div> : null}
            <div>
              <p className="v3-line"><strong className="v3-state v3-state--urgent">{event.status === "paused" ? "Paused" : "Live now"}</strong>{event.location ? <span>{event.location}</span> : null}<span>{event.updateCount} {event.updateCount === 1 ? "update" : "updates"}</span></p>
              <h2><Link href={`/live/${event.slug}`}>{event.title}</Link></h2>
              {event.description ? <p>{event.description}</p> : null}
              <Link href={`/live/${event.slug}`} className="v3-button">{event.streamUrl ? "Watch and follow" : "Follow live updates"}</Link>
            </div>
          </article>
        ))}
        {!channel && !active.length ? <div className="v3-screen__none"><p>Nothing is live right now.{upcoming.length ? " The next coverage is listed below." : " When the newsroom goes live, coverage opens here."}</p><Link href="/latest">Read the latest news</Link></div> : null}
        {upcoming.length ? <Schedule events={upcoming} timeZone={timeZone} heading="Coming up" /> : null}
        {past.length ? <Schedule events={past.map((event) => ({ ...event, scheduledAt: event.startedAt ?? event.scheduledAt }))} timeZone={timeZone} heading="Past coverage" /> : null}
      </div>
    </div>
  );
}

export function LiveDetailV3({ event, timeZone, alerts }: { event: LiveCoverageDetail; timeZone: string; alerts: boolean }) {
  const active = event.status === "live" || event.status === "paused";
  const state = event.status === "live" ? "Live now" : event.status === "paused" ? "Coverage paused" : event.status === "scheduled" ? "Coming up" : "Coverage ended";
  return (
    <article className="v3-reading v3-live-detail">
      <header className="v3-page">
        <p className="v3-line"><strong className={`v3-state${active ? " v3-state--urgent" : ""}`}>{state}</strong>{event.location ? <span>{event.location}</span> : null}{event.status === "scheduled" ? <time dateTime={event.scheduledAt ?? undefined}>{when(event.scheduledAt, timeZone)}</time> : <time dateTime={event.updatedAt}>Updated {when(event.updatedAt, timeZone)}</time>}</p>
        <h1>{event.title}</h1>
        {event.description ? <p className="v3-article__dek">{event.description}</p> : null}
      </header>
      {active && event.streamUrl ? <div className="v3-article__media v3-page"><MediaStage priority item={{ id: `live:${event.id}`, kind: "video", src: event.streamUrl, title: event.title, href: `/live/${event.slug}`, poster: event.heroImageUrl, live: true }} /></div>
        : event.heroImageUrl ? <figure className="v3-article__media v3-page"><div className="v3-image"><Image src={event.heroImageUrl} alt={event.heroImageAlt ?? ""} fill priority sizes="(max-width: 1200px) 100vw, 1500px" /></div></figure> : null}
      <div className="v3-page v3-live-detail__updates"><LiveCoverageTimeline initialEvent={event} design="v3" timeZone={timeZone} />{active && alerts ? <SiteNotificationControl /> : null}</div>
    </article>
  );
}

export function ListenV3({ stories }: { stories: Story[] }) {
  const items: SiteMedia[] = stories.map((story) => ({ id: `story:${story.id}:audio`, kind: "audio", src: story.presentation!.audioUrl!, title: story.presentation!.audioTitle ?? story.headline, href: storyHref(story), poster: hasEditorialImage(story) ? story.image : null }));
  return (
    <div className="v3-screen">
      <div className="v3-page v3-listen">
        <h1>Listen</h1>
        <ContinuePlaying kind="audio" heading="Continue listening" />
        {stories.length ? (
          <ol>{stories.map((story, index) => (
            <li key={story.id}>
              <div><h2><Link href={storyHref(story)}>{story.headline}</Link></h2>{story.dek ? <p>{story.dek}</p> : null}<StoryLine story={story} /></div>
              <MediaStage item={items[index]!} next={items[index + 1] ?? null}><strong>{items[index]!.title}</strong></MediaStage>
            </li>
          ))}</ol>
        ) : <div className="v3-screen__none"><p>No audio is published right now. Audio reports appear here as soon as the newsroom releases them.</p><Link href="/latest">Read the latest news</Link></div>}
      </div>
    </div>
  );
}
