import type { Metadata } from "next";
import Link from "next/link";
import { StudioGate } from "@/components/studio/studio-gate";
import { StudioShell } from "@/components/studio/studio-shell";
import { StudioFrame } from "@/components/studio-games/frame";
import { hasDatabase } from "@harborline/backend/db";
import { getStudioUser } from "@/lib/auth";
import { gamesViewer } from "@/lib/games/studio";
import "./games-studio.css";

export const metadata: Metadata = { title: { default: "Games Studio", template: "%s | Games Studio" }, robots: { index: false, follow: false, noarchive: true } };
export default async function GamesStudioLayout({ children }: { children: React.ReactNode }) {
  const staff = await getStudioUser(); if (!staff) return <StudioGate><></></StudioGate>;
  const viewer = await gamesViewer();
  if (!viewer) return <StudioShell viewer={staff}><div className="desk"><header className="desk-head"><h1>Games Studio is for producers and editors</h1><p>Your role is {staff.role}. An administrator can change it on the Team page.</p></header><p><Link href="/studio">Back to the newsroom</Link></p></div></StudioShell>;
  return <StudioFrame name={viewer.name}>{hasDatabase() ? children : <><h1>The database isn’t connected</h1><p>Games Studio needs it to show anything.</p></>}</StudioFrame>;
}
