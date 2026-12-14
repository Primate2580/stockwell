import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

/** Pure helpers (no database, no env access) so they are easy to test. Callers pass the secret. */

export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Uniformly random 6-digit code, leading zeros kept ("004821"). */
export function generateCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

function hmac(value: string, secret: string): string {
  return createHmac("sha256", secret).update(value).digest("hex");
}

/** Session tokens are random and high-entropy, so a keyed hash is enough. Only the hash is stored. */
export function hashSessionToken(token: string, secret: string): string {
  return hmac(`session:${token}`, secret);
}

/** Invitation links carry a random token; the database stores only this hash. */
export function hashInviteToken(token: string, secret: string): string {
  return hmac(`invite:${token}`, secret);
}

/** Codes have only 10^6 possibilities, so they are keyed by secret + user + purpose and attempt-limited. */
export function hashVerificationCode(code: string, ctx: { userId: string; purpose: string }, secret: string): string {
  return hmac(`code:${ctx.purpose}:${ctx.userId}:${code}`, secret);
}

export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
