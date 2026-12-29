import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import type { Story, StoryPresentation } from "@harborline/contracts";
import { AdSlot } from "@/components/ad-slot";
import { MediaStage } from "@/components/media/site-player";
import { NewsletterForm } from "@/components/newsletter-form";
import { ArticleTextSizeControl } from "@/components/site-v2/article-text-size-control";
import { ReadingProgress } from "@/components/site-v2/reading-progress";
import { StoryItem, StoryState } from "@/components/site-v3/story-parts";
import { StoryActions } from "@/components/story-actions";
import { StoryRichContent } from "@/components/story-rich-content";
import { formatStoryDate } from "@/lib/format";
import { hasEditorialImage } from "@/lib/home-composition";
import type { SiteConfiguration } from "@/lib/site-settings";
import { storyNoteLabel } from "@/lib/story-notes";
import type { PublicStoryPackage } from "@/lib/story-packages";

type Props = {
  story: Story;
  related: Story[];
  storyPackage: PublicStoryPackage | null;
  configuration: SiteConfiguration;
  authorProfile?: { slug: string; avatarUrl?: string | null };
  shareLinks: { articleUrl: string; emailUrl: string; shareUrl: string; xUrl: string };
};

export function StoryV3({ story, related, storyPackage, configuration, authorProfile, shareLinks }: Props) {
  const presentation: StoryPresentation = story.presentation ?? { layout: "standard" };
  const { layout } = presentation;
  const authors = story.authors?.length ? story.authors : [story.author];
  // A few seconds between publish and save is not an update a reader needs to know about.
  const updated = story.updatedAt && Date.parse(story.updatedAt) - Date.parse(story.publishedAt) > 60_000 ? story.updatedAt : null;
  const pictured = hasEditorialImage(story);
  const href = `/story/${story.slug}`;
  const isOpinion = story.category === "opinion";

  return (
    <article className={`v3-article v3-article--${layout}${pictured || story.videoUrl ? "" : " v3-article--type"}${isOpinion ? " v3-article--opinion" : ""}`}>
      <ReadingProgress />
      <header className="v3-article__head v3-page" data-reading-progress-start>
        <p className="v3-line"><StoryState story={story} /><Link href={`/category/${story.category}`}>{story.categoryLabel}</Link>{isOpinion ? <span>Opinion</span> : null}</p>
        <h1>{story.headline}</h1>
        {story.dek ? <p className="v3-article__dek">{story.dek}</p> : null}
      </header>

      {story.videoUrl ? (
        <div className="v3-article__media v3-page"><MediaStage priority item={{ id: `story:${story.id}:video`, kind: "video", src: story.videoUrl, title: story.headline, href, poster: pictured ? story.image : null, captionsUrl: presentation.videoCaptionsUrl }} /></div>
      ) : pictured ? (
        <figure className="v3-article__media v3-page">
          <div className="v3-image"><Image src={story.image} alt={story.imageAlt} fill priority sizes="(max-width: 1200px) 100vw, 1500px" /></div>
          {presentation.imageCaption || presentation.imageCredit ? <figcaption>{presentation.imageCaption}{presentation.imageCredit ? <span>{presentation.imageCredit}</span> : null}</figcaption> : null}
        </figure>
      ) : null}

      <div className="v3-article__body v3-page" data-reading-progress-end>
        <div className="v3-article__by">
          <div>
            <p>By {authors.map((author, index) => (
              <Fragment key={author.id}>{index ? index === authors.length - 1 ? " and " : ", " : ""}{index === 0 && authorProfile ? <Link href={`/author/${authorProfile.slug}`} rel="author">{author.name}</Link> : author.name}</Fragment>
            ))}</p>
            <p>
              <time dateTime={story.publishedAt}>{formatStoryDate(story.publishedAt)}</time>
              {updated ? <span>Updated <time dateTime={updated}>{formatStoryDate(updated)}</time></span> : null}
              <span>{story.readingMinutes} minute read</span>
            </p>
          </div>
          <div className="v3-article__tools"><ArticleTextSizeControl /><StoryActions {...shareLinks} headline={story.headline} compact /></div>
        </div>
        <div className="v3-article__column">
          {presentation.audioUrl ? (
            <MediaStage item={{ id: `story:${story.id}:audio`, kind: "audio", src: presentation.audioUrl, title: presentation.audioTitle ?? story.headline, href, poster: pictured ? story.image : null }}>
              <strong>{presentation.audioTitle ?? story.headline}</strong>
            </MediaStage>
          ) : null}
          {presentation.corrections?.map((correction) => (
            <aside key={correction.at} className="v3-note v3-note--correction" aria-label="Correction"><strong>Correction, {formatStoryDate(correction.at)}</strong><p>{correction.text}</p></aside>
          ))}
          {story.publicNoteType && story.publicNote ? <aside className="v3-note" aria-label={storyNoteLabel(story.publicNoteType)}><strong>{storyNoteLabel(story.publicNoteType)}</strong><p>{story.publicNote}</p></aside> : null}
          {presentation.keyPoints?.length ? <aside className="v3-points" aria-labelledby="v3-points"><h2 id="v3-points">What to know</h2><ul>{presentation.keyPoints.map((point) => <li key={point}>{point}</li>)}</ul></aside> : null}
          <StoryRichContent document={story.richBody} fallback={story.body} dropCap={false} className="v3-copy" />
        </div>
        {story.whyItMatters || storyPackage ? (
          <aside className="v3-article__side" aria-label="Context">
            {story.whyItMatters ? <section><h2>Why it matters</h2><p>{story.whyItMatters}</p></section> : null}
            {storyPackage ? <PackagePanel storyPackage={storyPackage} currentId={story.id} /> : null}
          </aside>
        ) : null}
      </div>

      {presentation.gallery?.length ? <Gallery photos={presentation.gallery} title={story.headline} /> : null}

      <div className="v3-article__after v3-page">
        {presentation.timeline?.length ? (
          <section className="v3-timeline" aria-labelledby="v3-timeline"><h2 id="v3-timeline">How it unfolded</h2><ol>{presentation.timeline.map((entry, index) => (
            <li key={`${entry.when}-${index}`}><p>{entry.when}</p><h3>{entry.title}</h3>{entry.detail ? <p>{entry.detail}</p> : null}</li>
          ))}</ol></section>
        ) : null}
        {presentation.transcript ? <details className="v3-disclosure"><summary>Read the transcript</summary><div>{presentation.transcript.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div></details> : null}
        {presentation.sources?.length ? (
          <section className="v3-sources" aria-labelledby="v3-sources"><h2 id="v3-sources">Sources and documents</h2><ul>{presentation.sources.map((source) => <li key={source.label}>{source.url ? <a href={source.url} target="_blank" rel="noopener noreferrer nofollow">{source.label}</a> : source.label}</li>)}</ul></section>
        ) : null}
        <AdSlot placement="articleInline" label="Advertisement" />
        <section className="v3-about" aria-label="About this story">
          {story.location ? <p>Reported from {story.location}.</p> : null}
          <p>See something wrong? <Link href="/tips">Tell the newsroom</Link> or read <Link href="/standards">our standards</Link>.</p>
          {story.tags.length ? <p>More on {story.tags.map((tag, index) => <Fragment key={tag}>{index ? ", " : ""}<Link href={`/search?q=${encodeURIComponent(tag)}`}>{tag}</Link></Fragment>)}</p> : null}
        </section>
      </div>

      {related.length ? (
        <section className="v3-section v3-page" aria-labelledby="v3-related">
          <header className="v3-section-head"><h2 id="v3-related"><Link href={`/category/${story.category}`}>More from {story.categoryLabel}</Link></h2></header>
          <div className="v3-strip">{related.map((item) => <StoryItem key={item.id} story={item} image="photo" section={false} dek={!hasEditorialImage(item)} sizes="(max-width: 700px) 8rem, 30vw" />)}</div>
        </section>
      ) : null}

      {configuration.features.newsletters ? (
        <section className="v3-newsletter" aria-labelledby="v3-newsletter-title"><div className="v3-page">
          <div><h2 id="v3-newsletter-title">The Middlesex Morning</h2><p>A weekday email with the local reporting that matters.</p></div>
          <NewsletterForm />
        </div></section>
      ) : null}
    </article>
  );
}

function PackagePanel({ storyPackage, currentId }: { storyPackage: PublicStoryPackage; currentId: string }) {
  return (
    <section className="v3-package">
      <h2><Link href={`/topics/${storyPackage.slug}`}>{storyPackage.title}</Link></h2>
      <ol>{storyPackage.items.slice(0, 8).map((item) => {
        const here = item.kind === "story" && item.story.id === currentId;
        return (
          <li key={item.kind === "story" ? item.story.id : item.slug} className={here ? "is-here" : undefined}>
            {here ? <span aria-current="page">{item.story.headline}</span> : <Link href={item.kind === "story" ? `/story/${item.story.slug}` : `/live/${item.slug}`}>{item.kind === "story" ? item.story.headline : item.title}</Link>}
          </li>
        );
      })}</ol>
    </section>
  );
}

function Gallery({ photos, title }: { photos: NonNullable<StoryPresentation["gallery"]>; title: string }) {
  return (
    <section className="v3-gallery v3-page" aria-label={`Photographs: ${title}`}>
      {photos.map((photo, index) => (
        <figure key={`${photo.url}-${index}`}>
          {/* Newsroom photographs keep their own proportions, so their size is not known ahead of time. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.url} alt={photo.alt} loading="lazy" decoding="async" />
          {photo.caption || photo.credit ? <figcaption>{photo.caption}{photo.credit ? <span>{photo.credit}</span> : null}</figcaption> : null}
        </figure>
      ))}
    </section>
  );
}
