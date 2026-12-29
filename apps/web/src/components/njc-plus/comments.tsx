"use client";

import { useEffect, useState } from "react";

type Comment = {
  id: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  editedAt: string | null;
};

export function NjcPlusComments({ contentId }: { contentId: string }) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");
  const [reporting, setReporting] = useState<string | null>(null);
  const [reason, setReason] = useState("");

  async function load() {
    const response = await fetch(`/api/v1/plus/comments?contentId=${encodeURIComponent(contentId)}`);
    const payload = await response.json() as { data?: Comment[] };
    if (response.ok) setComments(payload.data ?? []);
    setBusy(false);
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  // The content identity is stable for the lifetime of this page.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentId]);

  async function submit() {
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/v1/plus/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentId, body }),
    });
    const payload = await response.json() as { error?: { message?: string } };
    setMessage(response.ok
      ? "Your comment is awaiting newsroom review."
      : payload.error?.message ?? "The comment could not be submitted.");
    if (response.ok) setBody("");
    setBusy(false);
  }

  async function report(commentId: string) {
    const response = await fetch("/api/v1/plus/comments/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentId, reason }),
    });
    const payload = await response.json() as { error?: { message?: string } };
    if (response.ok) setReporting(null);
    setMessage(response.ok ? "Thank you. An editor will look at it." : payload.error?.message ?? "The report could not be submitted.");
  }

  return (
    <section className="plus-comments" aria-labelledby="plus-comments-heading">
      <h2 id="plus-comments-heading">Conversation</h2>
      <form onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        <label htmlFor="plus-comment-body">Your comment</label>
        <textarea id="plus-comment-body" value={body} onChange={(event) => setBody(event.target.value)} maxLength={4000} rows={4} />
        <button className="plus-button" disabled={busy || body.trim().length < 2}>{busy ? "Sending" : "Send for review"}</button>
      </form>
      {message ? <p role="status">{message}</p> : null}
      {comments.map((comment) => (
        <article key={comment.id}>
          <time dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleDateString("en-US", { dateStyle: "long" })}</time>
          <p>{comment.body}</p>
          {reporting === comment.id
            ? <form onSubmit={(event) => { event.preventDefault(); void report(comment.id); }}><label htmlFor={`report-${comment.id}`}>What should the newsroom look at?</label><textarea id={`report-${comment.id}`} required minLength={3} maxLength={500} rows={2} value={reason} onChange={(event) => setReason(event.target.value)} /><button className="plus-button">Send report</button></form>
            : <button type="button" onClick={() => { setReporting(comment.id); setReason(""); }}>Report</button>}
        </article>
      ))}
      {!comments.length && !busy ? <p>No comments yet. Comments appear after an editor reads them.</p> : null}
    </section>
  );
}
