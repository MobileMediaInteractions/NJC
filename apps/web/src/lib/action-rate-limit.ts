import "server-only";

import { createHash } from "node:crypto";
import { Ratelimit } from "@upstash/ratelimit";
import { createRedisClient } from "@/lib/redis";

type Window = `${number} ${"s" | "m" | "h"}`;
export type ActionLimit = { name: string; max: number; window: Window };
export type ActionLimitResult = { ok: true } | { ok: false; reason: "limited" | "unavailable"; retryAfterSeconds: number };

const limiters = new Map<string, Ratelimit>();
const local = new Map<string, { count: number; reset: number }>();
const unitMs = { s: 1_000, m: 60_000, h: 3_600_000 } as const;

export function requestAddress(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

/** Limits one action per subject. Subjects are hashed before they leave the process. */
export async function limitAction(limit: ActionLimit, subject: string): Promise<ActionLimitResult> {
  const id = createHash("sha256").update(`${limit.name}:${subject}`).digest("hex");
  const redis = createRedisClient();
  if (redis) {
    let limiter = limiters.get(limit.name);
    if (!limiter) {
      limiter = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(limit.max, limit.window), prefix: `njcourier:action:${limit.name}` });
      limiters.set(limit.name, limiter);
    }
    const result = await limiter.limit(id);
    return result.success
      ? { ok: true }
      : { ok: false, reason: "limited", retryAfterSeconds: Math.max(1, Math.ceil((result.reset - Date.now()) / 1_000)) };
  }
  if (process.env.NODE_ENV === "production") return { ok: false, reason: "unavailable", retryAfterSeconds: 60 };
  const [amount, unit] = limit.window.split(" ") as [string, keyof typeof unitMs];
  const now = Date.now();
  const previous = local.get(id);
  const current = !previous || previous.reset <= now ? { count: 0, reset: now + Number(amount) * unitMs[unit] } : previous;
  current.count += 1;
  local.set(id, current);
  return current.count <= limit.max
    ? { ok: true }
    : { ok: false, reason: "limited", retryAfterSeconds: Math.max(1, Math.ceil((current.reset - now) / 1_000)) };
}
