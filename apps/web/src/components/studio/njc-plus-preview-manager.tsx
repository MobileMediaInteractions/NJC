"use client";

import { useEffect, useState } from "react";
import { Check, DateInput, Field, NoticeLine, useStudioRequest } from "@/components/studio/desk-form";
import { StudioAccountPicker } from "@/components/studio/guided-selectors";
import { Button } from "@/components/ui/button";
import type { StudioAccountSummary } from "@/lib/studio-account-types";

type Question = { id?: string; prompt: string; questionType: "rating" | "multiple_choice" | "yes_no" | "free_response"; required: boolean; options: string[]; sortOrder: number };
type Invitation = { id: string; userClerkId: string; status: string; startsAt: string; expiresAt: string | null; firstViewedAt: string | null; lastViewedAt: string | null; completedAt: string | null; revokedAt: string | null };
type PreviewPayload = { configuration: { enabled: boolean; disclaimer: string; opensAt: string | null; expiresAt: string | null }; invitations: Invitation[]; questions: Question[]; responses: Array<{ invitationId: string; overallRating: number | null; writtenFeedback: string; answers: Array<{ questionId: string; value: string | number | boolean }>; submittedAt: string }>; accounts: Array<Pick<StudioAccountSummary, "id" | "displayName" | "username">> } | null;
const defaultDisclaimer = "This is private preview material and may include unfinished picture, sound, music, visual effects, credits or placeholders. It may not represent the final release.";
const questionTypes = { free_response: "Written answer", rating: "Rating", yes_no: "Yes or no", multiple_choice: "Choose one" };

export function NjcPlusPreviewManager({ contentId }: { contentId: string }) {
  const endpoint = `/api/v1/studio/njc-plus/content/${contentId}/preview`;
  const [data, setData] = useState<PreviewPayload>(null);
  const [loaded, setLoaded] = useState(false);
  const [settings, setSettings] = useState<{ enabled: boolean; disclaimer: string; opensAt: string | null; expiresAt: string | null }>({ enabled: false, disclaimer: defaultDisclaimer, opensAt: null, expiresAt: null });
  const [questions, setQuestions] = useState<Question[]>([]);
  const [account, setAccount] = useState<StudioAccountSummary | null>(null);
  const [inviteExpiresAt, setInviteExpiresAt] = useState<string | null>(null);
  const { busy, notice, setNotice, send } = useStudioRequest();

  useEffect(() => {
    const controller = new AbortController();
    void fetch(endpoint, { cache: "no-store", signal: controller.signal }).then(async (response) => {
      const payload = await response.json() as { data?: PreviewPayload; error?: { message?: string } };
      if (!response.ok) throw new Error(payload.error?.message);
      const next = payload.data ?? null;
      setData(next);
      if (next) { setSettings(next.configuration); setQuestions(next.questions); }
      setLoaded(true);
    }).catch((error: Error) => { if (error.name !== "AbortError") setNotice({ tone: "error", text: "Courier Cut settings could not be loaded. Reload to try again." }); });
    return () => controller.abort();
  }, [endpoint, setNotice]);

  async function act(body: Record<string, unknown>, success: string) { const next = await send<PreviewPayload>(endpoint, body, success); if (next) setData(next); return Boolean(next); }
  const editQuestion = (index: number, change: Partial<Question>) => setQuestions((current) => current.map((item, position) => position === index ? { ...item, ...change } : item));
  const ratings = data?.responses.flatMap((response) => response.overallRating === null ? [] : [response.overallRating]) ?? [];
  const date = (value: string) => new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(value));
  const activity = (invitation: Invitation) => invitation.status === "revoked" ? "Access ended" : invitation.completedAt ? "Watched to the end" : invitation.lastViewedAt ? `Last watched ${date(invitation.lastViewedAt)}` : "Hasn’t opened it";

  return (
    <section className="desk-section" id="courier-cut">
      <header><h2>The Courier Cut</h2></header>
      <p className="composer__hint">Let chosen people watch this title before release and tell you what they think. It stays out of NJC+ for everyone else.</p>
      <NoticeLine notice={notice} />
      <fieldset disabled={!loaded || busy}>
        <legend className="sr-only">Private screening</legend>
        <div className="desk-form__grid">
          <div className="is-wide"><Check label="Invited people can watch" checked={settings.enabled} onChange={(enabled) => setSettings({ ...settings, enabled })} /></div>
          <Field label="Opens"><DateInput value={settings.opensAt} onChange={(opensAt) => setSettings({ ...settings, opensAt })} /></Field>
          <Field label="Closes"><DateInput value={settings.expiresAt} onChange={(expiresAt) => setSettings({ ...settings, expiresAt })} /></Field>
          <Field label="Shown before it plays" wide><textarea rows={3} minLength={40} value={settings.disclaimer} onChange={(event) => setSettings({ ...settings, disclaimer: event.target.value })} /></Field>
        </div>
        <h3>Questions afterwards</h3>
        <p className="composer__hint">Viewers can always give a rating and write a reaction. Add anything else you want to know.</p>
        {questions.map((question, index) => (
          <div className="desk-question" key={question.id ?? index}>
            <Field label={`Question ${index + 1}`}><input value={question.prompt} maxLength={500} onChange={(event) => editQuestion(index, { prompt: event.target.value })} /></Field>
            <Field label="Answered with"><select value={question.questionType} onChange={(event) => editQuestion(index, { questionType: event.target.value as Question["questionType"] })}>{Object.entries(questionTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
            {question.questionType === "multiple_choice" ? <Field label="Choices, one per line"><textarea rows={3} defaultValue={question.options.join("\n")} onChange={(event) => editQuestion(index, { options: event.target.value.split("\n").map((value) => value.trim()).filter(Boolean) })} /></Field> : null}
            <div className="desk-checks"><Check label="Must be answered" checked={question.required} onChange={(required) => editQuestion(index, { required })} /></div>
            <div className="composer__row"><button type="button" onClick={() => setQuestions((current) => current.filter((_, position) => position !== index))}>Remove question {index + 1}</button></div>
          </div>
        ))}
        <div className="composer__row"><button type="button" onClick={() => setQuestions((current) => [...current, { prompt: "", questionType: "free_response", required: false, options: [], sortOrder: current.length }])}>Add a question</button></div>
        <div className="desk-actions desk-picked"><Button type="button" disabled={settings.disclaimer.trim().length < 40 || questions.some((question) => question.prompt.trim().length < 3 || (question.questionType === "multiple_choice" && question.options.length < 2))} onClick={() => void act({ action: "configure", configuration: { ...settings, questions: questions.map((question, index) => ({ ...question, sortOrder: index })) } }, "Screening settings saved.")}>Save screening</Button></div>
      </fieldset>
      {data ? (
        <>
          <h3>Invited people</h3>
          {data.invitations.length ? <ul className="desk-list">{data.invitations.map((invitation) => {
            const response = data.responses.find((item) => item.invitationId === invitation.id);
            const name = data.accounts.find((item) => item.id === invitation.userClerkId)?.displayName ?? "Unknown account";
            return (
              <li key={invitation.id}>
                <strong>{name}</strong>{invitation.status !== "revoked" ? <button type="button" disabled={busy} onClick={() => void act({ action: "revoke", invitationId: invitation.id }, `${name} can no longer watch.`)}>End access<span className="sr-only"> for {name}</span></button> : null}
                <span>{activity(invitation)}{response ? response.overallRating ? `, rated it ${response.overallRating} of 5` : ", left feedback" : ""}</span>
                {response ? <details className="desk-more"><summary>Read feedback</summary><p>{response.writtenFeedback || "No written reaction."}</p>{response.answers.map((answer) => <p key={answer.questionId}><strong>{data.questions.find((question) => question.id === answer.questionId)?.prompt ?? "An earlier question"}</strong><br />{typeof answer.value === "boolean" ? answer.value ? "Yes" : "No" : String(answer.value)}</p>)}</details> : null}
              </li>
            );
          })}</ul> : <p className="desk-none">Nobody has been invited.</p>}
          {ratings.length ? <p className="composer__hint">Average rating {(ratings.reduce((sum, value) => sum + value, 0) / ratings.length).toFixed(1)} of 5 from {ratings.length} {ratings.length === 1 ? "person" : "people"}.</p> : null}
          <div className="desk-form__grid">
            <div className="desk-field is-wide"><span>Invite someone</span><StudioAccountPicker value={account} onChange={setAccount} disabled={busy} /></div>
            <Field label="Their access ends" hint="Leave empty to use the closing time above."><DateInput value={inviteExpiresAt} onChange={setInviteExpiresAt} /></Field>
          </div>
          <div className="desk-actions desk-picked"><Button type="button" variant="outline" disabled={!account || busy} onClick={() => void act({ action: "invite", userClerkId: account!.id, expiresAt: inviteExpiresAt }, `${account!.displayName} can now watch.`).then((done) => { if (done) { setAccount(null); setInviteExpiresAt(null); } })}>Give access</Button></div>
        </>
      ) : null}
    </section>
  );
}
