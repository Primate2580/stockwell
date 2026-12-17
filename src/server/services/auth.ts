import "server-only";
import { env } from "@/lib/env";
import { defaultBrand } from "@/config/brand";
import { isUniqueViolation } from "@/lib/db-errors";
import type { VerificationPurpose } from "@/generated/prisma/enums";
import { getEmailProvider } from "@/server/adapters";
import { burnPasswordCheck, hashPassword, verifyPassword } from "@/server/auth/password";
import { generateCode, hashVerificationCode, safeEqual } from "@/server/auth/tokens";
import { createSession, destroyCurrentSession } from "@/server/auth/session";
import { resolveHomePath } from "@/server/auth/context";
import { rateLimit } from "@/server/security/rate-limit";
import { accountRepository, codeRepository, userRepository } from "@/server/repositories/auth";
import type { RequestMeta } from "@/server/http/meta";
import { forgotPasswordSchema, resetPasswordSchema, signInSchema, signUpSchema, verifyEmailSchema } from "@/server/validation/auth";
import { zodFieldErrors } from "@/server/validation/errors";
import { fail, type ActionResult } from "./result";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
export const CODE_TTL_MS = 10 * MINUTE;
export const RESEND_COOLDOWN_SEC = 60;
export const MAX_CODE_ATTEMPTS = 5;

const secret = () => env().SESSION_SECRET;
const GENERIC_SIGN_IN_ERROR = "Incorrect email or password.";

type Redirect = { redirectTo: string };

/* ───────────── verification codes ───────────── */

function codeEmail(purpose: VerificationPurpose, code: string, firstName: string) {
  const brand = defaultBrand.name;
  if (purpose === "EMAIL_VERIFY") {
    return {
      subject: `Your ${brand} verification code`,
      body: `Hi ${firstName},\n\nYour ${brand} verification code is ${code}.\nIt expires in 10 minutes.\n\nIf you did not create an account, you can ignore this message.`,
    };
  }
  return {
    subject: `Your ${brand} password reset code`,
    body: `Hi ${firstName},\n\nYour ${brand} password reset code is ${code}.\nIt expires in 10 minutes.\n\nIf you did not ask to reset your password, you can ignore this message and your password will stay the same.`,
  };
}

/** Creates a fresh code and "sends" it through the email adapter (simulated in development). */
async function issueCode(
  user: { id: string; email: string; firstName: string },
  purpose: VerificationPurpose,
): Promise<{ ok: true } | { ok: false; retryAfterSec: number; sendFailed?: boolean }> {
  const last = await codeRepository.latestCreatedAt(user.id, purpose);
  if (last) {
    const wait = RESEND_COOLDOWN_SEC - Math.floor((Date.now() - last.getTime()) / 1000);
    if (wait > 0) return { ok: false, retryAfterSec: wait };
  }
  const code = generateCode();
  await codeRepository.issue(user.id, purpose, hashVerificationCode(code, { userId: user.id, purpose }, secret()), new Date(Date.now() + CODE_TTL_MS));
  const mail = codeEmail(purpose, code, user.firstName);
  try {
    await getEmailProvider().send({ to: user.email, subject: mail.subject, body: mail.body, kind: purpose });
  } catch (error) {
    console.error("could not send the code email", error);
    await codeRepository.discard(user.id, purpose); // so a resend is allowed straight away
    return { ok: false, retryAfterSec: 0, sendFailed: true };
  }
  return { ok: true };
}

type CodeCheck = { status: "ok"; codeId: string } | { status: "expired" } | { status: "locked" } | { status: "invalid"; attemptsLeft: number };

async function checkCode(userId: string, purpose: VerificationPurpose, code: string): Promise<CodeCheck> {
  const row = await codeRepository.latestActive(userId, purpose);
  if (!row || row.expiresAt.getTime() <= Date.now()) return { status: "expired" };
  if (row.attempts >= MAX_CODE_ATTEMPTS) return { status: "locked" };
  if (safeEqual(row.codeHash, hashVerificationCode(code, { userId, purpose }, secret()))) return { status: "ok", codeId: row.id };
  await codeRepository.recordFailedAttempt(row.id);
  const attemptsLeft = MAX_CODE_ATTEMPTS - (row.attempts + 1);
  return attemptsLeft <= 0 ? { status: "locked" } : { status: "invalid", attemptsLeft };
}

function codeProblem(check: Exclude<CodeCheck, { status: "ok" }>): string {
  switch (check.status) {
    case "expired": return "That code has expired. Request a new one.";
    case "locked": return "Too many incorrect attempts. Request a new code.";
    case "invalid": return `That code is not correct. ${check.attemptsLeft} ${check.attemptsLeft === 1 ? "attempt" : "attempts"} left.`;
  }
}

/** Seconds until another code may be requested (0 = now). Used to start the resend countdown. */
export async function resendCooldownRemaining(userId: string, purpose: VerificationPurpose): Promise<number> {
  const last = await codeRepository.latestCreatedAt(userId, purpose);
  if (!last) return 0;
  return Math.max(0, RESEND_COOLDOWN_SEC - Math.floor((Date.now() - last.getTime()) / 1000));
}

export const emailIsSimulated = () => getEmailProvider().key === "simulated";

/* ───────────── sign up / sign in / out ───────────── */

export async function signUp(input: unknown, meta: RequestMeta): Promise<ActionResult<Redirect>> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return fail("Please check the highlighted fields.", { fieldErrors: zodFieldErrors(parsed.error) });
  const data = parsed.data;

  if (meta.ipAddress) {
    const limited = rateLimit(`signup:ip:${meta.ipAddress}`, { limit: 8, windowMs: HOUR });
    if (!limited.ok) return fail("Too many sign-up attempts. Please try again later.", { retryAfterSec: limited.retryAfterSec });
  }

  const emailTaken = { email: "An account with this email already exists. Try signing in instead." };
  try {
    if (await userRepository.findByEmail(data.email)) return fail(emailTaken.email, { fieldErrors: emailTaken });
    const user = await userRepository.create({
      email: data.email,
      passwordHash: await hashPassword(data.password),
      firstName: data.firstName,
      lastName: data.lastName,
      phone: data.phone,
    });
    await createSession(user.id, { remember: true, meta });
    await issueCode(user, "EMAIL_VERIFY");
    return { ok: true, redirectTo: "/verify-email" };
  } catch (error) {
    if (isUniqueViolation(error, "email")) return fail(emailTaken.email, { fieldErrors: emailTaken });
    console.error("signUp failed", error);
    return fail("Something went wrong on our side. Please try again.");
  }
}

export async function signIn(input: unknown, meta: RequestMeta): Promise<ActionResult<Redirect>> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return fail("Please check the highlighted fields.", { fieldErrors: zodFieldErrors(parsed.error) });
  const { email, password, remember } = parsed.data;

  const byEmail = rateLimit(`login:email:${email}`, { limit: 8, windowMs: 15 * MINUTE });
  const byIp = meta.ipAddress ? rateLimit(`login:ip:${meta.ipAddress}`, { limit: 30, windowMs: 15 * MINUTE }) : { ok: true, retryAfterSec: 0 };
  if (!byEmail.ok || !byIp.ok) {
    return fail("Too many sign-in attempts. Please wait a few minutes and try again.", { retryAfterSec: Math.max(byEmail.retryAfterSec, byIp.retryAfterSec) });
  }

  try {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      await burnPasswordCheck(password);
      return fail(GENERIC_SIGN_IN_ERROR);
    }
    if (!(await verifyPassword(user.passwordHash, password))) return fail(GENERIC_SIGN_IN_ERROR);

    await userRepository.recordLogin(user.id);
    await createSession(user.id, { remember, meta });
    if (!user.emailVerifiedAt) {
      await issueCode(user, "EMAIL_VERIFY"); // cooldown makes this a no-op if a fresh code already exists
      return { ok: true, redirectTo: "/verify-email" };
    }
    return { ok: true, redirectTo: await resolveHomePath(user.id) };
  } catch (error) {
    console.error("signIn failed", error);
    return fail("Something went wrong on our side. Please try again.");
  }
}

export async function signOut(): Promise<void> {
  await destroyCurrentSession();
}

/* ───────────── email verification ───────────── */

export async function verifyEmail(user: { id: string; email: string; emailVerifiedAt: Date | null }, input: unknown): Promise<ActionResult<Redirect>> {
  const parsed = verifyEmailSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Enter the 6-digit code.");
  if (user.emailVerifiedAt) return { ok: true, redirectTo: await resolveHomePath(user.id) };

  const limited = rateLimit(`verify:user:${user.id}`, { limit: 20, windowMs: 15 * MINUTE });
  if (!limited.ok) return fail("Too many attempts. Please wait a few minutes.", { retryAfterSec: limited.retryAfterSec });

  try {
    const check = await checkCode(user.id, "EMAIL_VERIFY", parsed.data.code);
    if (check.status !== "ok") return fail(codeProblem(check));
    await accountRepository.completeEmailVerification({ codeId: check.codeId, userId: user.id, email: user.email });
    return { ok: true, redirectTo: await resolveHomePath(user.id) };
  } catch (error) {
    console.error("verifyEmail failed", error);
    return fail("Something went wrong on our side. Please try again.");
  }
}

export async function resendVerificationCode(user: { id: string; email: string; firstName: string; emailVerifiedAt: Date | null }): Promise<ActionResult<{ cooldownSec: number }>> {
  if (user.emailVerifiedAt) return fail("Your email is already verified.");
  const limited = rateLimit(`resend:user:${user.id}`, { limit: 6, windowMs: HOUR });
  if (!limited.ok) return fail("You have requested several codes. Please try again later.", { retryAfterSec: limited.retryAfterSec });
  try {
    const result = await issueCode(user, "EMAIL_VERIFY");
    if (!result.ok && result.sendFailed) return fail("We could not send the email. Check the address and try again in a moment.");
    if (!result.ok) return fail(`Please wait ${result.retryAfterSec}s before requesting another code.`, { retryAfterSec: result.retryAfterSec });
    return { ok: true, cooldownSec: RESEND_COOLDOWN_SEC };
  } catch (error) {
    console.error("resendVerificationCode failed", error);
    return fail("We could not create a new code. Please try again.");
  }
}

/* ───────────── password reset ───────────── */

/**
 * Always answers the same way so the form cannot be used to discover which emails have accounts.
 * A code is only created when the account exists.
 */
export async function requestPasswordReset(input: unknown, meta: RequestMeta): Promise<ActionResult<Redirect>> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return fail("Enter a valid email address.", { fieldErrors: zodFieldErrors(parsed.error) });
  const { email } = parsed.data;
  const redirectTo = `/reset-password?email=${encodeURIComponent(email)}`;

  const byEmail = rateLimit(`reset:email:${email}`, { limit: 5, windowMs: HOUR });
  const byIp = meta.ipAddress ? rateLimit(`reset:ip:${meta.ipAddress}`, { limit: 15, windowMs: HOUR }) : { ok: true, retryAfterSec: 0 };
  if (!byEmail.ok || !byIp.ok) return fail("Too many reset requests. Please try again later.", { retryAfterSec: Math.max(byEmail.retryAfterSec, byIp.retryAfterSec) });

  try {
    const user = await userRepository.findByEmail(email);
    if (user) await issueCode(user, "PASSWORD_RESET");
  } catch (error) {
    console.error("requestPasswordReset failed", error);
    return fail("Something went wrong on our side. Please try again.");
  }
  return { ok: true, redirectTo };
}

export async function resetPassword(input: unknown, meta: RequestMeta): Promise<ActionResult<Redirect>> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return fail("Please check the highlighted fields.", { fieldErrors: zodFieldErrors(parsed.error) });
  const { email, code, password } = parsed.data;

  const byEmail = rateLimit(`resetcheck:email:${email}`, { limit: 10, windowMs: 15 * MINUTE });
  const byIp = meta.ipAddress ? rateLimit(`resetcheck:ip:${meta.ipAddress}`, { limit: 30, windowMs: 15 * MINUTE }) : { ok: true, retryAfterSec: 0 };
  if (!byEmail.ok || !byIp.ok) return fail("Too many attempts. Please wait a few minutes.", { retryAfterSec: Math.max(byEmail.retryAfterSec, byIp.retryAfterSec) });

  const invalid = "That code is not valid. Check it, or request a new one.";
  try {
    const user = await userRepository.findByEmail(email);
    if (!user) {
      await burnPasswordCheck(password);
      return fail(invalid);
    }
    const check = await checkCode(user.id, "PASSWORD_RESET", code);
    if (check.status !== "ok") return fail(check.status === "invalid" ? codeProblem(check) : invalid);
    await accountRepository.completePasswordReset({ codeId: check.codeId, userId: user.id, passwordHash: await hashPassword(password) });
    await accountRepository.markEmailVerifiedIfNeeded(user.id);
    return { ok: true, redirectTo: "/login?reset=1" };
  } catch (error) {
    console.error("resetPassword failed", error);
    return fail("Something went wrong on our side. Please try again.");
  }
}
