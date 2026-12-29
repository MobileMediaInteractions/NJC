import { redirect } from "next/navigation";

/** While NJC+ is not public, its one open door is the page where a beta key is used. */
export const njcPlusEntryPath = "/plus/invite";

export function redirectUnavailableNjcPlus(): never {
  redirect(njcPlusEntryPath);
}
