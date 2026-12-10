import { z } from "zod";
import { email } from "./common";

/** Shared by the browser form and the server action, so both enforce the same rules. */
export const contactRequestSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name").max(120),
  email,
  businessInfo: z.string().trim().min(2, "Tell us your business name and rough monthly volume").max(200),
  message: z.string().trim().max(2000, "Please keep your message under 2,000 characters").optional().or(z.literal("")),
  /** Honeypot: hidden from people, filled in by bots. Must stay empty. */
  website: z.string().max(0).optional().or(z.literal("")),
});

export type ContactRequestInput = z.infer<typeof contactRequestSchema>;
