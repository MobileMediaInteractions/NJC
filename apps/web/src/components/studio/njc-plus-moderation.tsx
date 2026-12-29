"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { NoticeLine, useStudioRequest } from "@/components/studio/desk-form";
import { Button } from "@/components/ui/button";

export type ModerationComment = { id: string; title: string; author: string; body: string; status: string; at: string; reports: Array<{ id: string; reason: string; at: string }> };
type Target = { kind: "comment" | "report"; id: string; status: string; verb: string };

export function NjcPlusModeration({ comments }: { comments: ModerationComment[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<"pending" | "reported" | "done">("pending");
  const [target, setTarget] = useState<Target | null>(null);
  const [reason, setReason] = useState("");
  const { busy, notice, send } = useStudioRequest();
  const groups = {
    pending: comments.filter((comment) => comment.status === "pending"),
    reported: comments.filter((comment) => comment.reports.length && comment.status !== "deleted"),
    done: comments.filter((comment) => comment.status !== "pending" && !comment.reports.length),
  };
  async function confirm() {
    if (!target) return;
    const done = await send("/api/v1/studio/njc-plus/comments", { target: target.kind, id: target.id, status: target.status, reason }, "Done. The reason is kept in the history.", "PATCH");
    if (done) { setTarget(null); setReason(""); router.refresh(); }
  }
  const choose = (kind: Target["kind"], id: string, status: string, verb: string) => { setTarget({ kind, id, status, verb }); setReason(status === "approved" ? "Meets the comment standards" : ""); };
  const reasonForm = (id: string) => target?.id === id ? (
    <form className="desk-dialog" onSubmit={(event) => { event.preventDefault(); void confirm(); }}>
      <label className="desk-field"><span>Why? Kept in the NJC+ history.</span><input autoFocus required minLength={4} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
      <div className="desk-actions"><Button type="submit" size="sm" disabled={busy || reason.trim().length < 4}>{target.verb}</Button><Button type="button" size="sm" variant="outline" onClick={() => setTarget(null)}>Cancel</Button></div>
    </form>
  ) : null;

  return (
    <div className="queue">
      <NoticeLine notice={notice} />
      <div className="queue__tabs" role="group" aria-label="Comments">{([["pending", "Waiting"], ["reported", "Reported"], ["done", "Decided"]] as const).map(([value, label]) => <button key={value} type="button" aria-pressed={tab === value} onClick={() => setTab(value)}>{label} <span>{groups[value].length}</span></button>)}</div>
      {groups[tab].length ? groups[tab].map((comment) => (
        <article className="desk-question" key={comment.id}>
          <div><strong>{comment.author}</strong> <span className="composer__hint">on {comment.title}, {comment.at}{comment.status !== "pending" ? `, ${comment.status}` : ""}</span></div>
          <p className="whitespace-pre-wrap">{comment.body}</p>
          {comment.reports.map((report) => <div key={report.id}><p className="composer__hint">Reported {report.at}: {report.reason}</p>{reasonForm(report.id) ?? <div className="composer__row"><button type="button" onClick={() => choose("report", report.id, "dismissed", "Dismiss report")}>Dismiss this report</button></div>}</div>)}
          {reasonForm(comment.id) ?? <div className="composer__row">{comment.status !== "approved" ? <button type="button" onClick={() => choose("comment", comment.id, "approved", "Approve")}>Approve</button> : null}{comment.status !== "rejected" ? <button type="button" onClick={() => choose("comment", comment.id, "rejected", "Reject")}>{comment.status === "approved" ? "Take down" : "Reject"}</button> : null}</div>}
        </article>
      )) : <p className="desk-none">{tab === "pending" ? "No comments are waiting to be read." : tab === "reported" ? "No open reports." : "No comments have been decided yet."}</p>}
    </div>
  );
}
