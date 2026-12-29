import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Story } from "@harborline/contracts";
import { timeAgo } from "@/lib/format";
import { hasEditorialImage } from "@/lib/home-composition";

export function storyHref(story: Pick<Story, "slug">) {
  return `/story/${story.slug}`;
}

/** Urgent states are words in Courier Red; everything else stays in one plain line. */
export function StoryState({ story }: { story: Story }) {
  if (story.isBreaking) return <strong className="v3-state v3-state--urgent">Breaking</strong>;
  if (story.isLive) return <strong className="v3-state v3-state--urgent">Live</strong>;
  if (story.isDeveloping) return <strong className="v3-state">Developing</strong>;
  if (story.isExclusive) return <strong className="v3-state">Courier exclusive</strong>;
  return null;
}

export function StoryLine({ story, section = true }: { story: Story; section?: boolean }) {
  return (
    <p className="v3-line">
      <StoryState story={story} />
      {section ? <Link href={`/category/${story.category}`}>{story.categoryLabel}</Link> : null}
      <time dateTime={story.publishedAt}>{timeAgo(story.publishedAt)}</time>
    </p>
  );
}

export function StoryImage({ story, sizes, priority = false, ratio = "wide" }: { story: Story; sizes: string; priority?: boolean; ratio?: "wide" | "photo" | "square" | "cinema" }) {
  if (!hasEditorialImage(story)) return null;
  return (
    <Link href={storyHref(story)} className={`v3-image v3-image--${ratio}`} tabIndex={-1} aria-hidden="true">
      <Image src={story.image} alt="" fill sizes={sizes} priority={priority} />
      {story.videoUrl ? <span className="v3-image__play">Watch</span> : null}
    </Link>
  );
}

export function StoryItem({ story, level = 3, image, sizes = "(max-width: 700px) 100vw, 30vw", dek = false, size = "m", section = true, children }: {
  story: Story;
  level?: 2 | 3;
  image?: "wide" | "photo" | "square";
  sizes?: string;
  dek?: boolean;
  size?: "s" | "m" | "l";
  section?: boolean;
  children?: ReactNode;
}) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <article className={`v3-item v3-item--${size}`}>
      {image ? <StoryImage story={story} sizes={sizes} ratio={image} /> : null}
      <div>
        <Heading><Link href={storyHref(story)}>{story.headline}</Link></Heading>
        {dek && story.dek ? <p className="v3-item__dek">{story.dek}</p> : null}
        <StoryLine story={story} section={section} />
        {children}
      </div>
    </article>
  );
}
