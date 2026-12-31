import { GameRelease } from "@/components/studio/game-release";
import { getStudioUser } from "@/lib/auth";
import { interactiveIds, interactiveNames } from "@/lib/interactive/registry";
import { freeWeek } from "@/lib/store/window";

export const metadata = { title: "Release a game" };
export default async function ReleaseGamePage() {
  const viewer = await getStudioUser(); if (viewer?.role !== "admin") return <p className="desk-notice" data-tone="error">Only an administrator can release a game.</p>;
  return <>{interactiveIds.map((id) => <section key={id}><div className="desk-head"><div><h1>Release {interactiveNames[id]}</h1></div></div><GameRelease game={id} name={interactiveNames[id]} until={freeWeek().freeUntil} /></section>)}</>;
}
