"use client";

import { PublicLink } from "@/components/studio/public-link";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { StoryDeleteButton } from "@/components/studio/story-delete-button";
import { Button } from "@/components/ui/button";
import { countStoriesByQueueTab, storyMatchesQueueTab, storyQueueTabs, type StoryQueueTab } from "@/lib/story-queue";
import type { StoryStatus } from "@/lib/types";

export interface StudioStoryRow {
  id: string;
  slug: string;
  headline: string;
  categoryLabel: string;
  ownerName: string;
  status: StoryStatus;
  isActive: boolean;
  views: number;
  views7d: number;
  updatedLabel: string;
  updatedAt: string;
  canEdit: boolean;
}

type Sort = "updated" | "headline" | "views";
const pageSize = 25;

export function StudioStoryTabs({ rows, canDelete, canReview }: { rows: StudioStoryRow[]; canDelete: boolean; canReview: boolean }) {
  const params = useSearchParams();
  const counts = countStoriesByQueueTab(rows);
  const requested = params.get("queue") as StoryQueueTab | null;
  const fallback: StoryQueueTab = canReview && counts.submitted ? "submitted" : counts.active ? "active" : "complete";
  const [tab, setTab] = useState<StoryQueueTab>(storyQueueTabs.some((item) => item.value === requested) ? requested! : fallback);
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [section, setSection] = useState(params.get("section") ?? "");
  const [author, setAuthor] = useState(params.get("author") ?? "");
  const [sort, setSort] = useState<Sort>((params.get("sort") as Sort | null) ?? "updated");
  const [limit, setLimit] = useState(pageSize);
  const search = useDeferredValue(query.trim().toLowerCase());
  const sections = useMemo(() => [...new Set(rows.map((row) => row.categoryLabel))].sort(), [rows]);
  const authors = useMemo(() => [...new Set(rows.map((row) => row.ownerName))].sort(), [rows]);

  function remember(next: Partial<{ queue: string; q: string; section: string; author: string; sort: string }>) {
    const url = new URL(window.location.href);
    for (const [key, value] of Object.entries(next)) { if (value) url.searchParams.set(key, value); else url.searchParams.delete(key); }
    window.history.replaceState(null, "", url);
    setLimit(pageSize);
  }

  const visible = rows.filter((row) => storyMatchesQueueTab(row, tab)
    && (!section || row.categoryLabel === section) && (!author || row.ownerName === author)
    && (!search || row.headline.toLowerCase().includes(search)));
  if (sort === "headline") visible.sort((a, b) => a.headline.localeCompare(b.headline));
  else if (sort === "views") visible.sort((a, b) => b.views7d - a.views7d || b.views - a.views);
  const filtered = Boolean(search || section || author);

  return (
    <div className="queue">
      <div className="queue__tabs" role="group" aria-label="Story queues">
        {storyQueueTabs.map((item) => <button key={item.value} type="button" aria-pressed={tab === item.value} onClick={() => { setTab(item.value); remember({ queue: item.value }); }}>{item.label} <span>{counts[item.value]}</span></button>)}
      </div>
      <div className="queue__filters">
        <input type="search" aria-label="Find by headline" placeholder="Find by headline" value={query} onChange={(event) => { setQuery(event.target.value); remember({ q: event.target.value }); }} />
        <select aria-label="Section" value={section} onChange={(event) => { setSection(event.target.value); remember({ section: event.target.value }); }}><option value="">All sections</option>{sections.map((item) => <option key={item}>{item}</option>)}</select>
        <select aria-label="Author" value={author} onChange={(event) => { setAuthor(event.target.value); remember({ author: event.target.value }); }}><option value="">All authors</option>{authors.map((item) => <option key={item}>{item}</option>)}</select>
        <select aria-label="Sort" value={sort} onChange={(event) => { setSort(event.target.value as Sort); remember({ sort: event.target.value }); }}><option value="updated">Recently changed</option><option value="headline">Headline</option><option value="views">Most read this week</option></select>
      </div>
      {visible.length ? (
        <div className="queue__table">
          <table>
            <thead><tr><th scope="col">Story</th><th scope="col">Status</th><th scope="col" className="is-number">Reads, 7 days</th><th scope="col">Changed</th><th scope="col"><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>{visible.slice(0, limit).map((story) => <QueueRow key={story.id} story={story} canDelete={canDelete} canReview={canReview} />)}</tbody>
          </table>
        </div>
      ) : <p className="desk-none">{filtered ? "No story in this queue matches those filters." : emptyText[tab]}</p>}
      {visible.length > limit ? <Button variant="outline" onClick={() => setLimit((current) => current + pageSize)}>Show {Math.min(pageSize, visible.length - limit)} more of {visible.length}</Button> : null}
    </div>
  );
}

function QueueRow({ story, canDelete, canReview }: { story: StudioStoryRow; canDelete: boolean; canReview: boolean }) {
  const review = story.status === "review" && canReview;
  const edit = story.canEdit && (["draft", "review", "scheduled"].includes(story.status) || (story.status === "published" && story.isActive));
  const href = !review && edit ? `/studio/stories/${story.id}/edit` : `/studio/stories/${story.id}`;
  return (
    <tr>
      <td><Link href={href}>{story.headline}</Link><small>{story.ownerName}, {story.categoryLabel}</small></td>
      <td>{statusText(story)}</td>
      <td className="is-number">{story.status === "published" ? <span title={`${numbers.format(story.views)} in total`}>{numbers.format(story.views7d)}</span> : null}</td>
      <td><time dateTime={story.updatedAt}>{story.updatedLabel}</time></td>
      <td><div>
        <Link href={href}>{review ? "Review" : edit ? "Edit" : "Open"}<span className="sr-only"> {story.headline}</span></Link>
        {story.status === "published" ? <PublicLink href={`/story/${story.slug}`} target="_blank" rel="noopener noreferrer">View<span className="sr-only"> {story.headline} on the site</span></PublicLink> : null}
        {canDelete ? <StoryDeleteButton id={story.id} headline={story.headline} published={story.status === "published"} /> : null}
      </div></td>
    </tr>
  );
}

function statusText(story: StudioStoryRow) {
  if (story.status === "review") return "Submitted";
  if (story.status === "published") return story.isActive ? "Published, open for updates" : "Published";
  return story.status[0]!.toUpperCase() + story.status.slice(1);
}

const emptyText: Record<StoryQueueTab, string> = {
  active: "No stories are being worked on. Start one with New story.",
  drafts: "No drafts.",
  submitted: "No stories are waiting for review.",
  scheduled: "No stories are scheduled.",
  complete: "Nothing has been published yet.",
  archived: "No archived stories.",
};
const numbers = new Intl.NumberFormat("en-US");
