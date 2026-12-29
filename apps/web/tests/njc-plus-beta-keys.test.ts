import assert from "node:assert/strict";
import test from "node:test";
import { generateBetaKey, hashBetaKey, normalizeBetaKey } from "../src/lib/njc-plus-beta-key-secret";
import { betaKeyState, createBetaKeysInput } from "../src/lib/njc-plus-beta-keys";

const now = new Date("2026-06-15T12:00:00Z");
const batch = { activatesAt: new Date("2026-06-10T00:00:00Z"), redeemBy: new Date("2026-06-20T00:00:00Z") };
const unused = { redeemedAt: null, revokedAt: null };

test("keys are unique, readable and survive being retyped", () => {
  const keys = new Set(Array.from({ length: 2_000 }, generateBetaKey));
  assert.equal(keys.size, 2_000);
  const key = [...keys][0]!;
  assert.match(key, /^NJCP(-[0-9A-HJKMNP-TV-Z]{5}){4}$/);
  const normalized = normalizeBetaKey(key)!;
  assert.equal(normalized.length, 20);
  for (const typed of [key.toLowerCase(), key.replaceAll("-", " "), `  ${normalized} `, key.replaceAll("0", "O").replaceAll("1", "l")]) assert.equal(normalizeBetaKey(typed), normalized);
});

test("malformed keys are rejected before any lookup", () => {
  for (const value of ["", "NJCP", "NJCP-12345", "x".repeat(200), "NJCP-UUUUU-UUUUU-UUUUU-UUUUU"]) assert.equal(normalizeBetaKey(value), null);
});

test("the stored hash reveals nothing of the key", () => {
  const normalized = normalizeBetaKey(generateBetaKey())!;
  assert.match(hashBetaKey(normalized), /^[0-9a-f]{64}$/);
  assert.notEqual(hashBetaKey(normalized), hashBetaKey(normalizeBetaKey(generateBetaKey())!));
});

test("a key moves through its states, and a used key stays used", () => {
  assert.equal(betaKeyState(unused, { ...batch, activatesAt: new Date("2026-06-16T00:00:00Z") }, now), "generated");
  assert.equal(betaKeyState(unused, batch, now), "available");
  assert.equal(betaKeyState(unused, { ...batch, redeemBy: now }, now), "expired");
  assert.equal(betaKeyState({ redeemedAt: null, revokedAt: now }, batch, now), "revoked");
  assert.equal(betaKeyState({ redeemedAt: now, revokedAt: null }, { ...batch, redeemBy: new Date("2026-06-12T00:00:00Z") }, now), "redeemed");
});

test("a group of keys is checked before any are made", () => {
  const base = { name: "Reviewers", count: 2, featureKeys: ["njc_plus_video"], premiumContentIncluded: true, accessDays: 30, redeemBy: new Date(Date.now() + 864e5).toISOString(), reason: "Press screening" };
  assert.equal(createBetaKeysInput.safeParse(base).success, true);
  assert.equal(createBetaKeysInput.safeParse({ ...base, accessDays: 366 }).success, false);
  assert.equal(createBetaKeysInput.safeParse({ ...base, redeemBy: new Date(Date.now() - 1).toISOString() }).success, false);
  assert.equal(createBetaKeysInput.safeParse({ ...base, recipients: ["a@example.test"] }).success, false);
  assert.equal(createBetaKeysInput.safeParse({ ...base, recipients: ["A@example.test", "a@example.test"] }).success, false);
  assert.equal(createBetaKeysInput.safeParse({ ...base, restrictedClerkId: "user_1" }).success, false);
});
