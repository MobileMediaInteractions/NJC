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
import { isCourierCutHostRequest, isCourierCutSubdomainContentEnabled } from "@/lib/courier-cut";
import { isNjcPlusFeatureEnabled, isNjcPlusPublicEnabled } from "@/lib/feature-flags";
import { getPremiumContentBySlug, getPremiumContentConnections, requiredFeatureForContent, resolveNjcPlusSurface, resolvePremiumAccess } from "@/lib/njc-plus";
import { njcPlusAssets } from "@/lib/njc-plus-assets";
import { loadConnectedStories, loadPlusCatalog, loadPlusList, loadPlusProgress } from "@/lib/njc-plus-catalog";
import { plusHref, plusItem, type PlusItem } from "@/lib/njc-plus-item";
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
  const item = await getPremiumContentBySlug((await params).slug);
  if (!item) return hidden;
  if (!isPublic) return { ...hidden, title: item.title };
  const title = item.seoTitle || item.title;
  const description = item.seoDescription || item.summary;
  const image = item.socialImageUrl || item.presentation.backdropUrl || item.imageUrl || njcPlusAssets.signalField;
  return { title, description, robots: { index: !item.noIndex, follow: !item.noIndex }, openGraph: { type: item.mediaMimeType?.startsWith("video") ? "video.other" : "article", title, description, images: [image] } };
}

export default async function PremiumDetail({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ preview?: string; courier_cut?: string }> }) {
  const [{ slug }, { preview, courier_cut: courierCut }] = await Promise.all([params, searchParams]);
  const courierCutSurface = courierCut === "1";
  if (courierCutSurface && (!(await isCourierCutHostRequest()) || !(await isCourierCutSubdomainContentEnabled()))) notFound();
  // The Courier Cut host is a screening room, not a second catalog: only an
  // active, title-specific invitation may open a title there.
  const staffPreview = preview === "studio" ? (await resolveNjcPlusSurface({ preview })).studioPreview : false;
  const regular = courierCutSurface ? null : await getPremiumContentBySlug(slug, staffPreview);
  const invited = !regular && !staffPreview && await isNjcPlusFeatureEnabled("njc_plus_preview_club") ? await getAccessiblePreviewContentBySlug(slug) : null;
  const record = regular ?? invited?.content ?? null;
  const surface = invited
    ? { available: true, studioPreview: false, invitedBetaTester: false, betaFeatureKeys: [] as string[] }
    : await resolveNjcPlusSurface({ preview, feature: record ? requiredFeatureForContent(record.kind) ?? undefined : undefined });
  // Checked before "not found" so nobody outside can learn which titles exist.
  if (!surface.available) redirectUnavailableNjcPlus();
  if (!record) notFound();

  const access: Access = surface.studioPreview || invited ? { allowed: true, signedIn: true } : await resolvePremiumAccess(record);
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
  const item: PlusItem = catalog.byId.get(record.id) ?? plusItem(record);
  const look = record.presentation;
  const link = (path: string) => plusHref(path, surface.studioPreview);
  const seen = progress.get(record.id);
  const children = invited ? [] : catalog.childrenOf(record.id);
  const episodes = children.filter((child) => child.kind !== "clip");
  const extras = children.filter((child) => child.kind === "clip");
  const members = ["collection", "topic"].includes(record.kind) ? connections.related.flatMap((entry) => catalog.byId.get(entry.id) ?? []) : [];
  const related = members.length ? [] : connections.related.flatMap((entry) => catalog.byId.get(entry.id) ?? []);
  const parent = record.parentId ? catalog.byId.get(record.parentId) : undefined;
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
  const upNext = episodes.find((episode) => !progress.get(episode.id)?.completed) ?? episodes[0];
  const hasCopy = access.allowed && record.body.some((paragraph) => paragraph.trim());
  const next = connections.next;
  const comments = access.allowed && record.commentsEnabled && (commentsOn || surface.betaFeatureKeys.includes("njc_plus_comments"));
  const back = courierCutSurface ? { href: "/", label: "The Courier Cut" } : parent ? { href: link(`/plus/${parent.slug}`), label: parent.title } : null;

  return (
    <>
      <NjcPlusHeader studioPreview={surface.studioPreview} surface={courierCutSurface ? "courier-cut" : "njc-plus"} />
      <main id="main-content" className="plus-title-page">
        {back ? <p className="plus-parent"><Link href={back.href}>{back.label}</Link></p> : null}
        <TitleStage
          item={item} art={look.backdropUrl ?? record.imageUrl ?? njcPlusAssets.signalField} playback={playback}
          trailer={look.trailerUrl ? { src: look.trailerUrl, poster: look.trailerPosterUrl ?? null, captionsUrl: look.trailerCaptionsUrl ?? null } : null}
          readHref={hasCopy ? "#read" : null}
          primary={upNext ? { href: link(`/plus/${upNext.slug}`), label: `${progress.size && episodes.some((episode) => progress.has(episode.id)) ? "Continue with" : "Start with"} ${upNext.episode !== null ? `${upNext.season !== null && item.seasonCount > 1 ? `season ${upNext.season}, ` : ""}episode ${upNext.episode}` : upNext.title}` } : null}
          saved={savedIds.includes(record.id)} canSave={Boolean(accountId) && !invited && !surface.studioPreview}
          next={next ? { title: next.title, href: link(`/plus/${next.slug}`), image: next.imageUrl } : null}
        />
        {!access.allowed ? <Locked signedIn={access.signedIn} membership={paywalls} slug={record.slug} tester={surface.invitedBetaTester} /> : null}
        {episodes.length ? <EpisodeGuide episodes={episodes} progress={Object.fromEntries(progress)} studioPreview={surface.studioPreview} audio={item.format === "audio"} /> : null}
        <Band title="In this collection" items={members} studioPreview={surface.studioPreview} progress={progress} />
        {hasCopy ? <article id="read" className="plus-read">{item.format === "article" ? null : <h2>About</h2>}{record.body.filter((paragraph) => paragraph.trim()).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</article> : null}
        <Band title="Extras" form="row" items={extras} studioPreview={surface.studioPreview} progress={progress} />
        <Details record={record} allowed={access.allowed} />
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
        : membership ? <Link className="plus-button" href="/plus/join">See membership</Link>
          : tester ? null : <Link className="plus-button" href="/plus/invite">Use a beta key</Link>}
    </section>
  );
}

function Details({ record, allowed }: { record: NonNullable<Awaited<ReturnType<typeof getPremiumContentBySlug>>>; allowed: boolean }) {
  const look = record.presentation;
  const credits = look.credits?.length ? look.credits : [...record.authors, ...record.speakers].map((person) => ({ name: person.name, role: person.role ?? "" }));
  const available = [record.captionsUrl ? "Captions" : null, record.transcript ? "Transcript" : null, look.audioDescription ? "Audio description" : null, look.signLanguage ? "Sign language" : null].filter(Boolean).join(", ");
  const facts: Array<[string, React.ReactNode]> = [
    ...(record.publishedAt ? [["Released", <time key="released" dateTime={record.publishedAt.toISOString()}>{day.format(record.publishedAt)}</time>] as [string, React.ReactNode]] : []),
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
