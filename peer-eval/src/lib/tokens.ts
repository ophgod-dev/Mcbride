import { randomBytes, createHash } from "crypto";

/**
 * Generate a cryptographically secure invite token (URL-safe).
 * The RAW token is delivered to the evaluator and never stored.
 */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Hash a token for storage. We store only the hash so a DB leak cannot
 * reconstruct working invite URLs.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

const RATER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no easily-confused chars

/**
 * Mint a random anonymous rater code, e.g. "RATER-A9F2".
 * Generated fresh at final submission and never persisted against an evaluator.
 */
export function generateRaterCode(): string {
  const bytes = randomBytes(4);
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += RATER_ALPHABET[bytes[i] % RATER_ALPHABET.length];
  }
  return `RATER-${code}`;
}
