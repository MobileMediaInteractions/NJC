import { NjcPlusAccessWorkspace } from "@/components/studio/njc-plus-access-workspace";
import { getStudioUser } from "@/lib/auth";
import { getNjcPlusEditorOptions } from "@/lib/njc-plus-studio-options";

export const metadata = { title: "NJC+ access" };

export default async function AccessPage() {
  const viewer = await getStudioUser();
  if (!viewer) return null;
  if (viewer.role !== "admin") return <div className="desk-head"><div><h1>Access</h1><p>Only an administrator can see or change who has access.</p></div></div>;
  const options = await getNjcPlusEditorOptions();
  return <><div className="desk-head"><div><h1>Access</h1><p>Look up one person to see what they can open, and why. To invite a group, make keys in Beta access.</p></div></div><NjcPlusAccessWorkspace mode="access" tierOptions={options.tiers} contentOptions={options.content} /></>;
}
