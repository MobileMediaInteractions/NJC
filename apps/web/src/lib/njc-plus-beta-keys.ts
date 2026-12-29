import { z } from "zod";
import { njcPlusInvitedBetaFeatures } from "@/lib/njc-plus-features";

export const betaKeyStates = ["generated", "available", "redeemed", "expired", "revoked"] as const;
export type BetaKeyState = (typeof betaKeyStates)[number];

export function betaKeyState(
  key: { redeemedAt: Date | null; revokedAt: Date | null },
  batch: { activatesAt: Date; redeemBy: Date },
  now = new Date(),
): BetaKeyState {
  if (key.redeemedAt) return "redeemed";
  if (key.revokedAt) return "revoked";
  if (batch.redeemBy <= now) return "expired";
  return batch.activatesAt > now ? "generated" : "available";
}

export const betaKeyStateLabels: Record<BetaKeyState, string> = {
  generated: "Generated",
  available: "Available",
  redeemed: "Redeemed",
  expired: "Expired",
  revoked: "Revoked",
};

export const createBetaKeysInput = z.object({
  name: z.string().trim().min(2).max(120),
  count: z.number().int().min(1).max(100),
  recipients: z.array(z.email().max(254).transform((value) => value.toLowerCase())).max(100).default([]),
  restrictedClerkId: z.string().trim().min(3).max(200).nullable().optional(),
  featureKeys: z.array(z.enum(njcPlusInvitedBetaFeatures)).min(1),
  premiumContentIncluded: z.boolean(),
  contentIds: z.array(z.uuid()).max(100).default([]),
  showMemberBranding: z.boolean().default(false),
  accessDays: z.number().int().min(1).max(365),
  activatesAt: z.iso.datetime().nullable().optional(),
  redeemBy: z.iso.datetime(),
  reason: z.string().trim().min(8).max(500),
}).superRefine((value, context) => {
  if (value.recipients.length && value.recipients.length !== value.count) {
    context.addIssue({ code: "custom", path: ["count"], message: "Make one key for each address" });
  }
  if (new Set(value.recipients).size !== value.recipients.length) {
    context.addIssue({ code: "custom", path: ["recipients"], message: "An address appears twice" });
  }
  if (value.restrictedClerkId && (value.count !== 1 || value.recipients.length)) {
    context.addIssue({ code: "custom", path: ["restrictedClerkId"], message: "A key for one account must be a single key" });
  }
  const activates = value.activatesAt ? new Date(value.activatesAt) : new Date();
  if (new Date(value.redeemBy) <= activates) {
    context.addIssue({ code: "custom", path: ["redeemBy"], message: "The redemption deadline must be after the key becomes active" });
  }
});
export type CreateBetaKeysInput = z.infer<typeof createBetaKeysInput>;

export type BetaRedemptionProblem =
  | "invalid" | "not_yet_active" | "expired" | "revoked" | "already_used" | "wrong_account"
  | "already_member" | "already_testing" | "paused" | "full";

/** Reader-facing wording. Each says what happened and what to do next. */
export const betaRedemptionMessages: Record<BetaRedemptionProblem, string> = {
  invalid: "We don’t recognize that key. Check it against your invitation and try again.",
  not_yet_active: "This key isn’t active yet. Try again on the date in your invitation.",
  expired: "The deadline to use this key has passed. Ask the person who invited you for a new one.",
  revoked: "This key has been withdrawn. Ask the person who invited you for a new one.",
  already_used: "This key has already been used. Each key works once.",
  wrong_account: "This key was issued to a different account. Sign in with the address your invitation was sent to.",
  already_member: "Your account already has NJC+ access, so it doesn’t need a beta key. The key is still unused.",
  already_testing: "Your account already has beta access. The key is still unused.",
  paused: "Beta access on your account is paused. Contact the newsroom before using another key.",
  full: "Every beta place is taken right now. Your key is still unused, so you can try again later.",
};
