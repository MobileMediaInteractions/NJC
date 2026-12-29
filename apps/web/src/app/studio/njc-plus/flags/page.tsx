import { NjcPlusFlags } from "@/components/studio/njc-plus-flags";
import { getStudioUser } from "@/lib/auth";
import { getNjcPlusFlags } from "@/lib/feature-flags";

export const metadata = { title: "NJC+ release controls" };

export default async function ReleaseControlsPage() {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  const flags = await getNjcPlusFlags();
  return <><div className="desk-head"><div><h1>Release controls</h1><p>Decide who can enter NJC+ and which parts of it are on.</p></div></div><NjcPlusFlags initial={flags} canManage={viewer.role === "admin"} /></>;
}
