import { z } from "zod";
import { email, password, phone } from "./common";

const name = (label: string) => z.string().trim().min(1, `Enter your ${label}`).max(60, "That is too long");

export const signUpSchema = z.object({
  firstName: name("first name"),
  lastName: name("last name"),
  email,
  phone,
  password,
  acceptTerms: z.boolean().refine((v) => v === true, "You need to accept the Terms of Service and Privacy Policy"),
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "Enter your password").max(128),
  remember: z.boolean().default(true),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const forgotPasswordSchema = z.object({ email });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const codeField = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code");

export const verifyEmailSchema = z.object({ code: codeField });
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const resetPasswordSchema = z.object({ email, code: codeField, password });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
