import "server-only";

import { inArray } from "drizzle-orm";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { users } from "@harborline/backend/schema";

/** Display names for the account ids kept in history. Scheduled work is named as such. */
export async function loadStaffNames(ids: string[]) {
  const names = new Map<string, string>();
  const wanted = [...new Set(ids)].filter((id) => { if (id.startsWith("system:")) names.set(id, "Automatic schedule"); return !id.startsWith("system:"); });
  if (!wanted.length || !hasDatabase()) return names;
  const rows = await getDb().select({ id: users.clerkId, name: users.displayName }).from(users).where(inArray(users.clerkId, wanted));
  for (const row of rows) names.set(row.id, row.name);
  return names;
}
