import "server-only";

import { cache } from "react";
import { and, desc, eq } from "drizzle-orm";
import { getDb, hasDatabase } from "@harborline/backend/db";
import { publishedTips } from "@harborline/backend/schema";

export type PublicTip = { slug: string; headline: string; body: string; category: string; links: string[]; images: Array<{ url: string; alt: string }>; publishedAt: string; updatedAt: string };
/** Only public columns are read, so nothing about the sender can reach a page. */
const columns = { slug: publishedTips.slug, headline: publishedTips.headline, body: publishedTips.body, category: publishedTips.category, links: publishedTips.links, images: publishedTips.images, publishedAt: publishedTips.publishedAt, updatedAt: publishedTips.updatedAt };
const toPublic = (row: Omit<PublicTip, "publishedAt" | "updatedAt"> & { publishedAt: Date; updatedAt: Date }): PublicTip => ({ ...row, publishedAt: row.publishedAt.toISOString(), updatedAt: row.updatedAt.toISOString() });
export async function getPublishedTips(limit = 30): Promise<PublicTip[]> { return hasDatabase() ? (await getDb().select(columns).from(publishedTips).where(eq(publishedTips.status, "published")).orderBy(desc(publishedTips.publishedAt)).limit(limit)).map(toPublic) : []; }
export const getPublishedTip = cache(async (slug: string): Promise<PublicTip | null> => { if (!hasDatabase()) return null; const [row] = await getDb().select(columns).from(publishedTips).where(and(eq(publishedTips.slug, slug), eq(publishedTips.status, "published"))).limit(1); return row ? toPublic(row) : null; });
export const tipSlug = (headline: string, id: string) => `${headline.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 70).replace(/-+$/, "") || "tip"}-${id.replaceAll("-", "").slice(0, 8)}`;
