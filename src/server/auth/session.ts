import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { sessionRepository, type SessionUser } from "@/server/repositories/auth";
import type { RequestMeta } from "@/server/http/meta";
import { generateToken, hashSessionToken } from "./tokens";

export const SESSION_COOKIE = "sw_session";
const DAY = 86_400_000;
const REMEMBER_MS = 30 * DAY;
const SHORT_MS = DAY;
const TOUCH_EVERY_MS = 3_600_000;

const hash = (token: string) => hashSessionToken(token, env().SESSION_SECRET);

/**
 * Creates a database session and sets the cookie. The cookie holds a random token; only its
 * keyed hash is stored, so a database leak does not hand out live sessions. Actions and route
 * handlers only (cookies cannot be written while rendering).
 */
export async function createSession(userId: string, opts: { remember: boolean; meta: RequestMeta }): Promise<void> {
  const token = generateToken();
  const lifetime = opts.remember ? REMEMBER_MS : SHORT_MS;
  const expiresAt = new Date(Date.now() + lifetime);
  await sessionRepository.create({ userId, tokenHash: hash(token), expiresAt, userAgent: opts.meta.userAgent, ipAddress: opts.meta.ipAddress });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    // "Keep me signed in" = persistent cookie. Otherwise a browser-session cookie, and the server still expires it after a day.
    ...(opts.remember ? { expires: expiresAt } : {}),
  });
  // Housekeeping: drop expired sessions now and then (cheap, indexed).
  if (Math.random() < 0.05) void sessionRepository.deleteExpired().catch(() => undefined);
}

export type CurrentSession = { id: string; user: SessionUser };

/** Resolves the signed-in user for this request (cached per request). Read-only, safe in server components. */
export const getCurrentSession = cache(async (): Promise<CurrentSession | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = await sessionRepository.findByTokenHash(hash(token));
  if (!row || row.expiresAt.getTime() <= Date.now()) return null;
  if (Date.now() - row.lastUsedAt.getTime() > TOUCH_EVERY_MS) void sessionRepository.touch(row.id).catch(() => undefined);
  return { id: row.id, user: row.user };
});

export async function destroyCurrentSession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await sessionRepository.deleteByTokenHash(hash(token));
  jar.delete(SESSION_COOKIE);
}
