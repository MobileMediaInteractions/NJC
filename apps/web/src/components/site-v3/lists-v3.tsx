import Link from "next/link";
import type { Story } from "@harborline/contracts";
import { AdSlot } from "@/components/ad-slot";
import { StoryItem, storyHref } from "@/components/site-v3/story-parts";
import { buildRun, hasEditorialImage } from "@/lib/home-composition";
import type { PublicStoryPackage } from "@/lib/story-packages";

export function LatestV3({ stories, timeZone }: { stories: Story[]; timeZone: string }) {
  const days = buildRun(stories, timeZone);
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone });
  return (
    <div className="v3-reading v3-latest v3-page">
      <h1>Latest</h1>
      {!days.length ? <p className="v3-none">Nothing has been published yet. New reporting appears here first.</p> : days.map((day) => (
        <section key={day.key} aria-labelledby={`day-${day.key}`}>
          <h2 id={`day-${day.key}`}>{day.label}</h2>
          <ol>{day.stories.map((story) => (
            <li key={story.id} className={story.isBreaking || story.isLive ? "is-urgent" : undefined}>
              <time dateTime={story.publishedAt}>{time.format(new Date(story.publishedAt))}</time>
              <StoryItem story={story} image="photo" dek sizes="(max-width: 700px) 8rem, 14rem" />
            </li>
          ))}</ol>
        </section>
      ))}
    </div>
  );
}

export function SectionV3({ slug, label, description, stories }: { slug: string; label: string; description: string; stories: Story[] }) {
  const [lead, ...rest] = stories;
  const beside = rest.slice(0, 3);
  const more = rest.slice(3);
  return (
    <div className={`v3-reading v3-page v3-listing${slug === "opinion" ? " v3-listing--opinion" : ""}`}>
      <header><h1>{label}</h1><p>{description}</p></header>
      {!lead ? <p className="v3-none">No stories are published in this section yet. <Link href="/latest">See the latest news</Link>.</p> : (
        <>
          <div className={`v3-feature__body${hasEditorialImage(lead) && beside.length ? "" : " v3-listing__type"}`}>
            <StoryItem story={lead} level={2} image="photo" size="l" dek section={false} sizes="(max-width: 900px) 100vw, 62vw" />
            {beside.length ? <div className="v3-stack">{beside.map((story, index) => <StoryItem key={story.id} story={story} level={2} section={false} image={index === 0 ? "wide" : undefined} />)}</div> : null}
          </div>
          <AdSlot placement="sectionInline" />
          {more.length ? <section className="v3-more" aria-label={`More from ${label}`}>{more.map((story) => <StoryItem key={story.id} story={story} level={2} section={false} image="photo" dek sizes="(max-width: 700px) 8rem, 14rem" />)}</section> : null}
        </>
      )}
    </div>
  );
}

export function SearchV3({ query, stories, rejected }: { query: string; stories: Story[]; rejected: boolean }) {
  return (
    <div className="v3-reading v3-page v3-find">
      <h1 className="sr-only">Search</h1>
      <form action="/search" role="search">
        <label htmlFor="v3-find">Search the Courier</label>
        <div><input id="v3-find" name="q" type="search" defaultValue={query} maxLength={120} autoComplete="off" /><button type="submit">Search</button></div>
      </form>
      {rejected ? <p className="v3-none">That search could not be read. Try fewer words.</p> : null}
      {query ? (
        <section aria-labelledby="v3-find-results">
          <h2 id="v3-find-results">{stories.length === 0 ? `No stories match “${query}”` : `${stories.length}${stories.length === 50 ? " most recent" : ""} ${stories.length === 1 ? "story" : "stories"} for “${query}”`}</h2>
          {stories.length ? <div className="v3-more">{stories.map((story) => <StoryItem key={story.id} story={story} image="photo" dek sizes="(max-width: 700px) 8rem, 14rem" />)}</div> : <p className="v3-none">Check the spelling, try a town or a name, or <Link href="/latest">browse the latest news</Link>.</p>}
        </section>
      ) : null}
    </div>
  );
}

export function TopicV3({ storyPackage }: { storyPackage: PublicStoryPackage }) {
  return (
    <div className="v3-reading v3-page v3-topic">
      <header><h1>{storyPackage.title}</h1>{storyPackage.summary ? <p>{storyPackage.summary}</p> : null}</header>
      {storyPackage.items.length ? (
        <ol>{storyPackage.items.map((item) => (
          <li key={item.kind === "story" ? item.story.id : item.slug}>
            {item.note ? <p className="v3-topic__note">{item.note}</p> : null}
            {item.kind === "story" ? <StoryItem story={item.story} level={2} size="l" image="photo" dek sizes="(max-width: 700px) 100vw, 26rem" /> : (
              <article className="v3-item v3-item--l"><div><h2><Link href={`/live/${item.slug}`}>{item.title}</Link></h2><p className="v3-line"><span>{item.status === "live" ? "Live now" : "Live coverage"}</span></p></div></article>
            )}
          </li>
        ))}</ol>
      ) : <p className="v3-none">The stories in this collection are not available right now.</p>}
    </div>
  );
}

export { storyHref };
