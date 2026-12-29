import { createHash, randomBytes } from "node:crypto";

/** Crockford base 32: no I, L, O or U, so keys survive being read aloud or retyped. */
const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
const keyPrefix = "NJCP";
const keyLength = 20;

/** 100 random bits, shown once. */
export function generateBetaKey() {
  const bytes = randomBytes(keyLength);
  const body = Array.from(bytes, (byte) => alphabet[byte & 31]).join("");
  return `${keyPrefix}-${body.match(/.{5}/g)!.join("-")}`;
}

/** Accepts spaces, lower case, missing dashes and the usual look-alike letters. */
export function normalizeBetaKey(value: string) {
  const compact = value.toUpperCase().replace(/[^0-9A-Z]/g, "");
  const body = (compact.startsWith(keyPrefix) ? compact.slice(keyPrefix.length) : compact)
    .replaceAll("O", "0")
    .replace(/[IL]/g, "1");
  return body.length === keyLength && [...body].every((letter) => alphabet.includes(letter)) ? body : null;
}

/** The key holds enough randomness that a plain one-way hash cannot be reversed by guessing. */
export function hashBetaKey(normalized: string) {
  return createHash("sha256").update(`njc-plus-beta-key:v1:${normalized}`).digest("hex");
}
