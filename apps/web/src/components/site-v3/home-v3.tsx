import { Fragment } from "react";
import Image from "next/image";
import Link from "next/link";
import { GamesBand } from "@/components/games/games-band";
import { isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import type { LiveCoverageEvent, Story } from "@harborline/contracts";
import { AdSlot } from "@/components/ad-slot";
import { MediaStage } from "@/components/media/site-player";
import { NewsletterForm } from "@/components/newsletter-form";
import { StoryImage, StoryItem, StoryLine, storyHref } from "@/components/site-v3/story-parts";
import { communityBulletinPath, type PublicCommunityBulletin } from "@/lib/community-public-model";
import { hasEditorialImage, type HomeComposition, type HomeLead, type HomeSection, type RunDay } from "@/lib/home-composition";
import type { SiteConfiguration, V3HomepageModuleKey } from "@/lib/site-settings";

type Props = {
  composition: HomeComposition;
  configuration: SiteConfiguration;
  community: { bulletins: PublicCommunityBulletin[]; available: boolean };
  audio: Story[];
  date: string;
};

export function HomeV3({ composition, configuration, community, audio, date }: Props) {
  const { lead, arrangement, beside, run, liveTakeover } = composition;
  const { timezone, name } = configuration.publication;
  const modules = configuration.presentation.v3.home.modules;
  const showRun = modules.includes("run") && run.length > 0;

  return (
    <div className="v3-home">
      <h1 className="sr-only">{name}, {date}</h1>
      {liveTakeover ? <LiveTakeover event={liveTakeover} /> : null}
      {lead && arrangement === "cinematic" ? <CinematicLead lead={lead} /> : null}
      <div className={`v3-home__top v3-page${showRun ? "" : " v3-home__top--plain"}`}>
        {showRun ? <Run days={run} timeZone={timezone} date={date} /> : null}
        <div className="v3-home__lead">
          {!lead ? <NothingPublished /> : arrangement === "cinematic" ? (
            <div className="v3-trio">{beside.map((story) => <StoryItem key={story.id} story={story} level={2} image="photo" dek size="l" />)}</div>
          ) : arrangement === "pair" ? <PairLead lead={lead} beside={beside} /> : <SingleLead lead={lead} beside={beside} />}
        </div>
      </div>
      {modules.length ? null : <GamesBand />}
      {modules.map((module, index) => (
        <Fragment key={module}>
          <HomeModule module={module} composition={composition} configuration={configuration} community={community} audio={audio} />
          {index === 0 ? <GamesBand /> : null}
        </Fragment>
      ))}
      <div className="v3-page"><AdSlot placement="homepageLeaderboard" size="leaderboard" /></div>
    </div>
  );
}

function LeadLabel({ lead }: { lead: HomeLead }) {
  return lead.label && lead.source === "scheduled" ? <p className="v3-lead__label">{lead.label}</p> : null;
}

function SingleLead({ lead, beside }: { lead: HomeLead; beside: Story[] }) {
  const { story } = lead;
  const pictured = hasEditorialImage(story);
  return (
    <div className={`v3-lead${pictured ? "" : " v3-lead--type"}`}>
      <header>
        <LeadLabel lead={lead} />
        <h2><Link href={storyHref(story)}>{story.headline}</Link></h2>
      </header>
      {pictured ? <StoryImage story={story} priority ratio="photo" sizes="(max-width: 900px) 100vw, 56vw" /> : null}
      <div className="v3-lead__side">
        <div className="v3-lead__summary">
          {story.dek ? <p>{story.dek}</p> : null}
          <StoryLine story={story} />
        </div>
        {beside.map((item) => <StoryItem key={item.id} story={item} level={2} size="m" />)}
      </div>
    </div>
  );
}

function PairLead({ lead, beside }: { lead: HomeLead; beside: Story[] }) {
  const [second, ...rest] = beside;
  return (
    <div className="v3-pair">
      {[lead.story, second!].map((story, index) => (
        <article key={story.id}>
          <StoryImage story={story} priority={index === 0} ratio="photo" sizes="(max-width: 900px) 100vw, 38vw" />
          {index === 0 ? <LeadLabel lead={lead} /> : null}
          <h2><Link href={storyHref(story)}>{story.headline}</Link></h2>
          {story.dek ? <p>{story.dek}</p> : null}
          <StoryLine story={story} />
        </article>
      ))}
      {rest.length ? <div className="v3-pair__rest">{rest.map((story) => <StoryItem key={story.id} story={story} level={2} size="m" dek />)}</div> : null}
    </div>
  );
}

function CinematicLead({ lead }: { lead: HomeLead }) {
  const { story } = lead;
  return (
    <section className="v3-cinematic" aria-labelledby="v3-cinematic-title">
      <StoryImage story={story} priority ratio="cinema" sizes="100vw" />
      <div className="v3-cinematic__copy v3-page">
        <div>
          <LeadLabel lead={lead} />
          <h2 id="v3-cinematic-title"><Link href={storyHref(story)}>{story.headline}</Link></h2>
        </div>
        <div>{story.dek ? <p>{story.dek}</p> : null}<StoryLine story={story} /></div>
      </div>
    </section>
  );
}

function LiveTakeover({ event }: { event: LiveCoverageEvent }) {
  return (
    <section className="v3-live" aria-labelledby="v3-live-title">
      <div className={`v3-page v3-live__inner${event.heroImageUrl ? "" : " v3-live__inner--type"}`}>
        <div>
          <p className="v3-live__state">{event.status === "paused" ? "Live coverage paused" : "Live now"}{event.location ? ` from ${event.location}` : ""}</p>
          <h2 id="v3-live-title"><Link href={`/live/${event.slug}`}>{event.title}</Link></h2>
          {event.description ? <p>{event.description}</p> : null}
          <Link href={`/live/${event.slug}`} className="v3-button">{event.streamUrl ? "Watch and follow" : "Follow live updates"}</Link>
        </div>
        {event.heroImageUrl ? <div className="v3-image v3-image--wide"><Image src={event.heroImageUrl} alt={event.heroImageAlt ?? ""} fill priority sizes="(max-width: 900px) 100vw, 55vw" /></div> : null}
      </div>
    </section>
  );
}

export function Run({ days, timeZone, date }: { days: RunDay[]; timeZone: string; date?: string }) {
  const time = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", timeZone });
  return (
    <section className="v3-run" aria-labelledby="v3-run-title">
      <header><h2 id="v3-run-title">Latest</h2>{date ? <p>{date}</p> : null}</header>
      {days.map((day) => (
        <div key={day.key} className="v3-run__day">
          <h3>{day.label}</h3>
          <ol>
            {day.stories.map((story) => (
              <li key={story.id} className={story.isBreaking || story.isLive ? "is-urgent" : undefined}>
                <time dateTime={story.publishedAt}>{time.format(new Date(story.publishedAt))}</time>
                <Link href={storyHref(story)}>{story.headline}</Link>
              </li>
            ))}
          </ol>
        </div>
      ))}
      <Link href="/latest" className="v3-run__end">All latest news</Link>
    </section>
  );
}

function HomeModule({ module, composition, configuration, community, audio }: { module: V3HomepageModuleKey } & Omit<Props, "date">) {
  if (module === "watch") return composition.video.length ? <WatchBand stories={composition.video} /> : null;
  if (module === "sections") return composition.sections.length ? <Sections sections={composition.sections} /> : null;
  if (module === "community") return configuration.features.community && community.bulletins.length ? <CommunityBand bulletins={community.bulletins} timeZone={configuration.publication.timezone} /> : null;
  if (module === "listen") return audio.length ? (
    <section className="v3-section v3-page v3-listen" aria-labelledby="v3-listen-title">
      <header className="v3-section-head"><h2 id="v3-listen-title"><Link href="/listen">Listen</Link></h2></header>
      <div className="v3-listen__row">{audio.map((story) => (
        <MediaStage key={story.id} item={{ id: `story:${story.id}:audio`, kind: "audio", src: story.presentation!.audioUrl!, title: story.presentation!.audioTitle ?? story.headline, href: storyHref(story), poster: hasEditorialImage(story) ? story.image : null }}><strong>{story.headline}</strong></MediaStage>
      ))}</div>
    </section>
  ) : null;
  if (module === "newsletter") return configuration.features.newsletters ? (
    <section className="v3-newsletter" aria-labelledby="v3-newsletter-title">
      <div className="v3-page">
        <div><h2 id="v3-newsletter-title">The Middlesex Morning</h2><p>A weekday email with the local reporting that matters. Breaking alerts are separate.</p></div>
        <NewsletterForm />
      </div>
    </section>
  ) : null;
  if (module === "plus") return <PlusBand />;
  return null;
}

/** Appears only while NJC+ has a public page to point at. */
async function PlusBand() {
  if (!(await isNjcPlusPublicEnabled())) return null;
  return <section className="v3-section v3-page" aria-labelledby="v3-plus-title"><header className="v3-section-head"><h2 id="v3-plus-title"><Link href="/plus">NJC+</Link></h2></header><p>Films, series and audio from the Courier. The beta is open by invitation. <Link href="/plus">See what it is</Link></p></section>;
}

function WatchBand({ stories }: { stories: Story[] }) {
  const [first, ...rest] = stories;
  return (
    <section className="v3-watch" aria-labelledby="v3-watch-title">
      <div className="v3-page">
        <header className="v3-section-head"><h2 id="v3-watch-title"><Link href="/watch">Watch</Link></h2></header>
        <div className={`v3-watch__grid${rest.length ? "" : " v3-watch__grid--one"}`}>
          <StoryItem story={first!} image="wide" size="l" dek sizes="(max-width: 900px) 100vw, 60vw" />
          {rest.length ? <div>{rest.map((story) => <StoryItem key={story.id} story={story} image="wide" size="s" sizes="180px" />)}</div> : null}
        </div>
      </div>
    </section>
  );
}

/** Depth decides the form: one feature, one strip, then compact columns. Opinion is always set in type. */
function Sections({ sections }: { sections: HomeSection[] }) {
  const opinion = sections.find((section) => section.slug === "opinion");
  const [feature, strip, ...columns] = sections.filter((section) => section !== opinion);
  return (
    <>
      {feature ? <FeatureSection section={feature} /> : null}
      {opinion ? <OpinionSection section={opinion} /> : null}
      {strip ? <StripSection section={strip} /> : null}
      {columns.length ? <div className="v3-columns v3-page">{columns.map((section) => <ColumnSection key={section.slug} section={section} />)}</div> : null}
    </>
  );
}

function SectionHead({ section }: { section: HomeSection }) {
  return <header className="v3-section-head"><h2 id={`v3-section-${section.slug}`}><Link href={`/category/${section.slug}`}>{section.label}</Link></h2></header>;
}

function FeatureSection({ section }: { section: HomeSection }) {
  const [first, ...rest] = section.stories;
  return (
    <section className={`v3-section v3-feature v3-page${hasEditorialImage(first!) ? "" : " v3-feature--type"}`} aria-labelledby={`v3-section-${section.slug}`}>
      <SectionHead section={section} />
      <div className="v3-feature__body">
        <StoryItem story={first!} image="photo" size="l" dek section={false} sizes="(max-width: 900px) 100vw, 60vw" />
        <div className="v3-stack">{rest.map((story, index) => <StoryItem key={story.id} story={story} section={false} image={rest.length < 3 && index === 0 ? "wide" : undefined} />)}</div>
      </div>
    </section>
  );
}

function StripSection({ section }: { section: HomeSection }) {
  return (
    <section className="v3-section v3-page" aria-labelledby={`v3-section-${section.slug}`}>
      <SectionHead section={section} />
      <div className="v3-strip">{section.stories.slice(0, 4).map((story) => (
        <StoryItem key={story.id} story={story} section={false} image="square" dek={!hasEditorialImage(story)} sizes="(max-width: 700px) 8rem, 23vw" />
      ))}</div>
    </section>
  );
}

function OpinionSection({ section }: { section: HomeSection }) {
  return (
    <section className="v3-opinion" aria-labelledby={`v3-section-${section.slug}`}>
      <div className="v3-page">
        <SectionHead section={section} />
        <div className="v3-opinion__list">{section.stories.slice(0, 3).map((story) => (
          <article key={story.id}>
            <p>{story.author.name}</p>
            <h3><Link href={storyHref(story)}>{story.headline}</Link></h3>
          </article>
        ))}</div>
      </div>
    </section>
  );
}

function ColumnSection({ section }: { section: HomeSection }) {
  const [first, ...rest] = section.stories;
  return (
    <section className="v3-section" aria-labelledby={`v3-section-${section.slug}`}>
      <SectionHead section={section} />
      <StoryItem story={first!} image="wide" section={false} sizes="(max-width: 900px) 100vw, 45vw" />
      <div className="v3-stack v3-stack--tight">{rest.slice(0, 3).map((story) => <StoryItem key={story.id} story={story} size="s" section={false} />)}</div>
    </section>
  );
}

function CommunityBand({ bulletins, timeZone }: { bulletins: PublicCommunityBulletin[]; timeZone: string }) {
  const day = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone });
  return (
    <section className="v3-community v3-page" aria-labelledby="v3-community-title">
      <header className="v3-section-head"><h2 id="v3-community-title"><Link href="/community">In the community</Link></h2><Link href="/community#submit-event">Send an event</Link></header>
      <ul>
        {bulletins.map((bulletin) => (
          <li key={bulletin.id}>
            <p>{bulletin.startsAt ? <time dateTime={bulletin.startsAt.toISOString()}>{day.format(bulletin.startsAt)}</time> : "Ongoing"}</p>
            <h3><Link href={communityBulletinPath(bulletin.slug)}>{bulletin.title}</Link></h3>
            <p>{[bulletin.venue, bulletin.city].filter(Boolean).join(", ")}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NothingPublished() {
  return (
    <div className="v3-empty">
      <h2>No stories are available right now.</h2>
      <p>New reporting appears here as soon as it is published. You can still <Link href="/tips">send the newsroom a tip</Link> or <Link href="/community">see community events</Link>.</p>
    </div>
  );
}
