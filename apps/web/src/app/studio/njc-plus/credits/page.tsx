import { NjcPlusAccessWorkspace } from "@/components/studio/njc-plus-access-workspace";
import { getStudioUser } from "@/lib/auth";

export const metadata = { title: "NJC+ credits" };

export default async function CreditsPage() {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  if (viewer.role !== "admin") return <div className="desk-head"><div><h1>Credits</h1><p>Only an administrator can see or change credit balances.</p></div></div>;
  return <><div className="desk-head"><div><h1>Credits</h1><p>Look up one person’s balance and every change behind it.</p></div></div><NjcPlusAccessWorkspace mode="credits" /></>;
}
