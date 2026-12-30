import { socialMetadata } from "@/lib/social/metadata";
import { revisionOf, socialCardPath } from "@/lib/social/pages";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Band } from "@/components/njc-plus/bands";
import { NjcPlusHeader } from "@/components/njc-plus/brand";
import { NjcPlusComments } from "@/components/njc-plus/comments";
import { EpisodeGuide } from "@/components/njc-plus/episode-guide";
import { PreviewFeedback } from "@/components/njc-plus/preview-feedback";
import { TitleStage, type PlusPlayback } from "@/components/njc-plus/title-stage";
import { getOptionalAccountId } from "@/lib/auth";
import { exclusivityOver } from "@/lib/interactive/pass";
import { readSave } from "@/lib/interactive/service";
import { courierCutPath } from "@/lib/courier-cut";
import { isNjcPlusFeatureEnabled, isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { getAnnouncedContentBySlug, getPremiumContentBySlug, getPremiumContentConnections, requiredFeatureForContent, resolveNjcPlusSurface, resolvePremiumAccess } from "@/lib/njc-plus";
import { njcPlusAssets } from "@/lib/njc-plus-assets";
import { loadComingSoon, loadConnectedStories, loadPlusCatalog, loadPlusList, loadPlusProgress } from "@/lib/njc-plus-catalog";
import { isTrailerExtra, isUpcomingPremiumContent } from "@/lib/njc-plus-contract";
import { plusArrival, plusHref, plusItem, type PlusItem } from "@/lib/njc-plus-item";
import { getAccessiblePreviewContentBySlug, getPlaybackPresentation, getPreviewViewerDetails } from "@/lib/njc-plus-preview";
import { redirectUnavailableNjcPlus } from "@/lib/njc-plus-routing";
import { getSiteOrigin } from "@/lib/origin";
import { siteConfig } from "@/lib/site";

const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long", timeZone: siteConfig.timezone });
type Access = { allowed: boolean; signedIn: boolean };

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const hidden = { robots: { index: false, follow: false } };
  const [isPublic, surface] = await Promise.all([isNjcPlusPublicEnabled(), resolveNjcPlusSurface()]);
  if (!isPublic && !surface.available) return hidden;
  const { slug } = await params;
  const item = await getPremiumContentBySlug(slug) ?? await getAnnouncedContentBySlug(slug);
  if (!item) return hidden;
  if (!isPublic) return { ...hidden, title: item.title };
  const title = item.seoTitle || item.title;
  const description = item.seoDescription || item.summary;
  const type = item.mediaMimeType?.startsWith("video") ? "video.other" : "article";
  return socialMetadata({ title, description, path: `/plus/${item.slug}`, type, siteName: "NJC+", index: !item.noIndex, picture: { url: socialCardPath("plus", item.slug, "wide", revisionOf(item.updatedAt)), width: 1200, height: 630, alt: `Artwork for ${item.title} on NJC+.` } });
}

export default async function PremiumDetail({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string }> }) {
  const [{ slug }, { preview }] = await Promise.all([params, searchParams]);
  const staffPreview = preview === "studio" ? (await resolveNjcPlusSurface({ preview })).studioPreview : false;
  const regular = await getPremiumContentBySlug(slug, staffPreview);
  const invited = !regular && !staffPreview && await isNjcPlusFeatureEnabled("njc_plus_preview_club") ? await getAccessiblePreviewContentBySlug(slug) : null;
  const announced = regular || invited ? null : await getAnnouncedContentBySlug(slug);
  const record = regular ?? invited?.content ?? announced;
  // Before release a title has a page for its trailer, extras and details. The programme stays closed.
  const upcoming = Boolean(record && !invited && isUpcomingPremiumContent(record));
  const surface = invited
    ? { available: true, studioPreview: false, invitedBetaTester: false, betaFeatureKeys: [] as string[] }
    : await resolveNjcPlusSurface({ preview, feature: record ? requiredFeatureForContent(record.kind) ?? undefined : undefined });
  // Checked before "not found" so nobody outside can learn which titles exist.
  if (!surface.available) redirectUnavailableNjcPlus();
  if (!record) notFound();

  const signedIn = record.kind === "interactive" && exclusivityOver(record) && Boolean(await getOptionalAccountId());
  const access: Access = surface.studioPreview || invited || (signedIn && !announced) ? { allowed: true, signedIn: true } : announced ? { allowed: false, signedIn: Boolean(await getOptionalAccountId()) } : await resolvePremiumAccess(record);
  const [catalog, progress, savedIds, accountId, connections, stories, playbackDetails, previewDetails, paywalls, commentsOn] = await Promise.all([
    loadPlusCatalog(surface),
    loadPlusProgress(),
    loadPlusList(),
    getOptionalAccountId(),
    invited ? { related: [], previous: null, next: null } : getPremiumContentConnections(record, surface.studioPreview, surface.betaFeatureKeys),
    loadConnectedStories(record.presentation.storyIds),
    access.allowed && record.mediaUrl ? getPlaybackPresentation(record) : null,
    invited ? getPreviewViewerDetails(invited.access.preview.id, invited.access.invitation.id) : null,
    isNjcPlusFeatureEnabled("njc_plus_paywalls"),
    isNjcPlusFeatureEnabled("njc_plus_comments"),
  ]);
  const children = invited ? [] : catalog.childrenOf(record.id);
  const item: PlusItem = catalog.byId.get(record.id) ?? plusItem(record, [], upcoming);
  const look = record.presentation;
  const link = (path: string) => plusHref(path, surface.studioPreview);
  const seen = progress.get(record.id);
  const episodes = children.filter((child) => child.kind !== "clip");
  const extras = children.filter((child) => child.kind === "clip");
  const trailers = extras.filter((child) => isTrailerExtra(child.extraType)).toReversed();
  const more = extras.filter((child) => !isTrailerExtra(child.extraType));
  // Without a trailer of its own, a title opens with the newest one on its page.
  const lead = look.trailerUrl || !trailers.length ? null : await getPremiumContentBySlug(trailers[0]!.slug, surface.studioPreview);
  const trailer = look.trailerUrl ? { src: look.trailerUrl, poster: look.trailerPosterUrl ?? null, captionsUrl: look.trailerCaptionsUrl ?? null }
    : lead?.mediaUrl && (surface.studioPreview || (await resolvePremiumAccess(lead)).allowed) ? { src: lead.mediaUrl, poster: lead.imageUrl, captionsUrl: lead.captionsUrl } : null;
  const members = ["collection", "topic"].includes(record.kind) ? connections.related.flatMap((entry) => catalog.byId.get(entry.id) ?? []) : [];
  const companions = invited ? { to: [], pieces: [] } : catalog.companionsOf(item);
  const shown = new Set([...companions.to, ...companions.pieces].map((entry) => entry.id));
  const related = members.length ? [] : connections.related.flatMap((entry) => catalog.byId.get(entry.id) ?? []).filter((entry) => !shown.has(entry.id));
  const parent = record.parentId ? catalog.byId.get(record.parentId) ?? (await loadComingSoon(surface)).find((entry) => entry.id === record.parentId) : undefined;
  const inCollections = catalog.titles.filter((entry) => ["collection", "topic"].includes(entry.kind) && entry.relatedIds.includes(record.id));
  const playable = access.allowed && Boolean(record.mediaUrl) && item.format !== "article" && !item.container;
  const playback: PlusPlayback | null = playable ? {
    src: invited ? `/api/v1/plus/previews/${encodeURIComponent(slug)}/media` : record.mediaUrl!,
    captionsUrl: record.captionsUrl,
    positionMs: seen?.positionMs ?? 0,
    completed: seen?.completed ?? false,
    segments: playbackDetails?.contentSegments ?? [],
    intro: playbackDetails?.platformIntro ?? null,
    notice: previewDetails?.configuration.disclaimer ?? null,
  } : null;
  // An interactive film opens on a page of its own, with the member's place kept in their account.
  const interactive = record.kind === "interactive" && access.allowed && Boolean(look.experienceId);
  const place = interactive && accountId ? await readSave(accountId, record.id) : null;
  const play = interactive ? { href: link(`/plus/${record.slug}/play`), label: place?.save && !place.save.finished ? "Continue" : place?.finished ? "Play again" : "Play" } : null;
  const upNext = episodes.find((episode) => !progress.get(episode.id)?.completed) ?? episodes[0];
  // Written work is itself the programme, so its text waits for release. A film or show may say what it is about.
  const hasCopy = (access.allowed || (upcoming && item.format !== "article")) && record.body.some((paragraph) => paragraph.trim());
  const next = connections.next;
  const comments = access.allowed && record.commentsEnabled && (commentsOn || surface.betaFeatureKeys.includes("njc_plus_comments"));
  const back = invited ? { href: courierCutPath, label: "The Courier Cut" } : parent ? { href: link(`/plus/${parent.slug}`), label: parent.title } : null;

  return (
    <>
      <NjcPlusHeader studioPreview={surface.studioPreview} surface={invited ? "courier-cut" : "njc-plus"} />
      <main id="main-content" className="plus-title-page">
        {back ? <p className="plus-parent"><Link href={back.href}>{back.label}</Link></p> : null}
        <TitleStage
          item={item} art={look.backdropUrl ?? record.imageUrl ?? njcPlusAssets.signalField} playback={playback}
          trailer={trailer}
          readHref={hasCopy ? "#read" : null}
          primary={play ?? (upNext ? { href: link(`/plus/${upNext.slug}`), label: `${progress.size && episodes.some((episode) => progress.has(episode.id)) ? "Continue with" : "Start with"} ${upNext.episode !== null ? `${upNext.season !== null && item.seasonCount > 1 ? `season ${upNext.season}, ` : ""}episode ${upNext.episode}` : upNext.title}` } : null)}
          notes={record.kind === "interactive" ? [place?.finished ? "You’ve finished this one." : null, look.contentNotes ?? null].filter((note) => note !== null) : []}
          saved={savedIds.includes(record.id)} canSave={Boolean(accountId) && !invited && !surface.studioPreview}
          next={next ? { title: next.title, href: link(`/plus/${next.slug}`), image: next.imageUrl } : null}
        />
        {!access.allowed && !upcoming ? <Locked signedIn={access.signedIn} membership={paywalls} slug={record.slug} tester={surface.invitedBetaTester} /> : null}
        {episodes.length ? <EpisodeGuide episodes={episodes} progress={Object.fromEntries(progress)} studioPreview={surface.studioPreview} audio={item.format === "audio"} /> : null}
        <Band title="In this collection" items={members} studioPreview={surface.studioPreview} progress={progress} />
        {hasCopy ? <article id="read" className="plus-read">{item.format === "article" ? null : <h2>About</h2>}{record.body.filter((paragraph) => paragraph.trim()).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</article> : null}
        <Band title="Trailers" form="row" items={trailers} studioPreview={surface.studioPreview} progress={progress} />
        <Band title="More" form="row" items={more} studioPreview={surface.studioPreview} progress={progress} />
        <Band title="Companion to" form="row" items={companions.to} studioPreview={surface.studioPreview} progress={progress} />
        <Band title="Companion pieces" form={companions.pieces.every((entry) => entry.format === "audio") ? "sound" : "row"} items={companions.pieces.map((entry) => ({ ...entry, companionTo: null }))} studioPreview={surface.studioPreview} progress={progress} />
        <Details record={record} allowed={access.allowed} arrives={upcoming ? plusArrival(plusItem(record, [], true)) : null} />
        {stories.length ? <section className="band"><header><h2>From the Courier newsroom</h2></header><ul className="words">{stories.map((story) => <li key={story.id}><h3><Link href={`${getSiteOrigin()}/story/${story.slug}`}>{story.headline}</Link></h3>{story.dek ? <p>{story.dek}</p> : null}</li>)}</ul></section> : null}
        {inCollections.length ? <section className="band"><header><h2>Part of</h2></header><ul className="words">{inCollections.map((entry) => <li key={entry.id}><h3><Link href={link(`/plus/${entry.slug}`)}>{entry.title}</Link></h3>{entry.summary ? <p>{entry.summary}</p> : null}</li>)}</ul></section> : null}
        <Band title="Related" items={related} studioPreview={surface.studioPreview} progress={progress} />
        {previewDetails ? <PreviewFeedback slug={slug} questions={previewDetails.questions} initial={previewDetails.response} /> : null}
        {comments ? <NjcPlusComments contentId={record.id} /> : null}
      </main>
    </>
  );
}

function Locked({ signedIn, membership, slug, tester }: { signedIn: boolean; membership: boolean; slug: string; tester: boolean }) {
  const text = !signedIn ? "Sign in to see whether your account includes this title."
    : tester ? "Your beta invitation covers selected titles, and this isn’t one of them."
      : membership ? "This title is part of an NJC+ membership." : "Your account doesn’t include this title.";
  return (
    <section className="plus-locked" aria-label="Access">
      <p>{text}</p>
      {!signedIn ? <Link className="plus-button" href={`/sign-in?redirect_url=${encodeURIComponent(`/plus/${slug}`)}`}>Sign in</Link>
        : membership ? <Link className="plus-button" href="/plus/join">See membership</Link> : null}
    </section>
  );
}

function Details({ record, allowed, arrives }: { record: NonNullable<Awaited<ReturnType<typeof getPremiumContentBySlug>>>; allowed: boolean; arrives: string | null }) {
  const look = record.presentation;
  const credits = look.credits?.length ? look.credits : [...record.authors, ...record.speakers].map((person) => ({ name: person.name, role: person.role ?? "" }));
  const available = [record.captionsUrl ? "Captions" : null, record.transcript ? "Transcript" : null, look.audioDescription ? "Audio description" : null, look.signLanguage ? "Sign language" : null].filter(Boolean).join(", ");
  const facts: Array<[string, React.ReactNode]> = [
    ...(arrives ? [["Release", arrives] as [string, React.ReactNode]] : record.publishedAt ? [["Released", <time key="released" dateTime={record.publishedAt.toISOString()}>{day.format(record.publishedAt)}</time>] as [string, React.ReactNode]] : []),
    ...(look.language ? [["Language", look.language] as [string, React.ReactNode]] : []),
    ...(available ? [["Accessibility", available] as [string, React.ReactNode]] : []),
    ...(look.contentNotes ? [["Good to know", look.contentNotes] as [string, React.ReactNode]] : []),
    ...(record.availableUntil ? [["Available until", day.format(record.availableUntil)] as [string, React.ReactNode]] : []),
    ...(record.categories.length ? [["Subjects", record.categories.join(", ")] as [string, React.ReactNode]] : []),
  ];
  const transcript = allowed ? record.transcript : null;
  if (!credits.length && !facts.length && !transcript) return null;
  return (
    <section className="plus-details" aria-label="Details">
      {credits.length ? <div><h2>Credits</h2><dl className="credits">{credits.map((credit, index) => <div key={`${credit.name}-${index}`}><dt>{credit.role || "With"}</dt><dd>{credit.name}</dd></div>)}</dl></div> : null}
      {facts.length ? <div><h2>Details</h2><dl>{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div> : null}
      {transcript ? <details className="plus-transcript"><summary>Read the transcript</summary><div>{transcript.split(/\n{2,}/).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div></details> : null}
    </section>
  );
}
