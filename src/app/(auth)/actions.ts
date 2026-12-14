"use server";
import { redirect } from "next/navigation";
import { requestMeta } from "@/server/http/meta";
import { requireUser } from "@/server/auth/context";
import { requestPasswordReset, resendVerificationCode, resetPassword, signIn, signOut, signUp, verifyEmail } from "@/server/services/auth";

/** Thin server actions: read the request, call the service. All rules live in the service layer. */

export async function signUpAction(input: unknown) {
  return signUp(input, await requestMeta());
}

export async function signInAction(input: unknown) {
  return signIn(input, await requestMeta());
}

export async function forgotPasswordAction(input: unknown) {
  return requestPasswordReset(input, await requestMeta());
}

export async function resetPasswordAction(input: unknown) {
  return resetPassword(input, await requestMeta());
}

export async function verifyEmailAction(input: unknown) {
  return verifyEmail(await requireUser(), input);
}

export async function resendCodeAction() {
  return resendVerificationCode(await requireUser());
}

export async function signOutAction() {
  await signOut();
  redirect("/login");
}
