import "server-only";

import { getEmployeeViewer } from "@/lib/employee-auth";

/** The signed-in person, only when they may see financial records. */
export async function getFinanceViewer() {
  const viewer = await getEmployeeViewer();
  return viewer?.capabilities.includes("tools:finance") ? viewer : null;
}
