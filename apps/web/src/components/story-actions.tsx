"use client";

import { useEffect, useRef, useState } from "react";
import { Bookmark, Share2 } from "lucide-react";
import { ShareOptions } from "@/components/share/share-options";
import {
  normalizeSavedStoryPath,
  readSavedStoryPaths,
  SAVED_STORIES_CHANGE_EVENT,
  writeSavedStoryPaths,
} from "@/lib/saved-stories";

type StoryActionsProps = {
  articleUrl: string;
  compact?: boolean;
  imageUrl?: string;
  headline: string;
  shareUrl: string;
};

function getSavedStoryUrls() {
  try {
    return readSavedStoryPaths(window.localStorage, window.location.origin);
  } catch {
    return [];
  }
}

function currentStoryPath(articleUrl: string) {
  return normalizeSavedStoryPath(window.location.pathname, window.location.origin)
    ?? normalizeSavedStoryPath(articleUrl, window.location.origin);
}

export function StoryActions({ articleUrl, compact = false, headline, imageUrl, shareUrl }: StoryActionsProps) {
  const [isSaved, setIsSaved] = useState(false);
  const [notice, setNotice] = useState(""), [sharing, setSharing] = useState(false), [tall, setTall] = useState(false), dialog = useRef<HTMLDialogElement>(null);
  const noticeTimer = useRef<number | null>(null);

  useEffect(() => {
    const syncSavedState = () => {
      const path = currentStoryPath(articleUrl);
      setIsSaved(Boolean(path && getSavedStoryUrls().includes(path)));
    };
    syncSavedState();
    window.addEventListener("storage", syncSavedState);
    window.addEventListener(SAVED_STORIES_CHANGE_EVENT, syncSavedState);
    return () => {
      window.removeEventListener("storage", syncSavedState);
      window.removeEventListener(SAVED_STORIES_CHANGE_EVENT, syncSavedState);
    };
  }, [articleUrl]);

  useEffect(() => () => {
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
  }, []);

  function showNotice(message: string) {
    setNotice(message);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(""), 3_000);
  }

  function toggleSaved() {
    try {
      const path = currentStoryPath(articleUrl);
      if (!path) {
        showNotice("This article does not have a valid local story address.");
        return;
      }
      const saved = getSavedStoryUrls();
      const nextSaved = writeSavedStoryPaths(
        window.localStorage,
        saved.includes(path) ? saved.filter((url) => url !== path) : [...saved, path],
        window.location.origin,
      );
      const nextState = nextSaved.includes(path);
      setIsSaved(nextState);
      window.dispatchEvent(new Event(SAVED_STORIES_CHANGE_EVENT));
      showNotice(nextState ? "Article saved on this device." : "Article removed from saved stories.");
    } catch {
      showNotice("This browser could not save the article.");
    }
  }

  const picture = imageUrl ? (() => { try { const url = new URL(imageUrl); url.searchParams.set("format", tall ? "story" : "wide"); return `${url.pathname}${url.search}`; } catch { return null; } })() : null;
  return (
    <div className={`story-actions${compact ? " story-actions--compact" : ""}`}>
      <div>
        <button type="button" aria-pressed={isSaved} onClick={toggleSaved}><Bookmark aria-hidden="true" className={isSaved ? "fill-current" : ""} />{isSaved ? "Saved" : "Save"}<span className="sr-only"> this article</span></button>
        <button type="button" aria-haspopup="dialog" onClick={() => { setSharing(true); dialog.current?.showModal(); }}><Share2 aria-hidden="true" />Share<span className="sr-only"> this article</span></button>
      </div>
      <p role="status">{notice}</p>
      <dialog ref={dialog} className="share-dialog" aria-label="Share this article" onClose={() => setSharing(false)} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
        <div><header><h2>Share this article</h2><button type="button" onClick={() => dialog.current?.close()}>Close</button></header>
          <p className="share-dialog__title">{headline}</p>
          {sharing ? <ShareOptions key={String(tall)} content={{ url: shareUrl, title: headline, text: headline }} picture={picture ? { url: picture, name: tall ? "new-jersey-courier-tall.png" : "new-jersey-courier.png", alt: `Share picture for ${headline}`, width: tall ? 1080 : 1200, height: tall ? 1920 : 630 } : undefined} /> : null}
          {picture ? <label className="share-dialog__tall"><input type="checkbox" checked={tall} onChange={(event) => setTall(event.target.checked)} />Tall picture, for stories and status posts</label> : null}
        </div>
      </dialog>
    </div>
  );
}
