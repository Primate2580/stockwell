import "server-only";
import nodemailer from "nodemailer";
import { env } from "@/lib/env";
import { defaultBrand } from "@/config/brand";
import type { EmailProvider, OutgoingEmail } from "./types";

function need(name: string, value: string | undefined): string {
  if (!value) throw new Error(`${name} must be set in .env for this EMAIL_PROVIDER`);
  return value;
}

/** Real delivery through any SMTP account (Gmail app password, Zoho, Brevo, your host...). */
export class SmtpEmailProvider implements EmailProvider {
  readonly key = "smtp";

  async send(email: OutgoingEmail) {
    const e = env();
    const user = need("SMTP_USER", e.SMTP_USER);
    const transport = nodemailer.createTransport({
      host: need("SMTP_HOST", e.SMTP_HOST),
      port: e.SMTP_PORT,
      secure: e.SMTP_PORT === 465,
      auth: { user, pass: need("SMTP_PASS", e.SMTP_PASS) },
      connectionTimeout: 10_000,
      socketTimeout: 20_000,
    });
    const info = await transport.sendMail({
      from: e.EMAIL_FROM || `${defaultBrand.name} <${user}>`,
      to: email.to, replyTo: email.replyTo, subject: email.subject, text: email.body,
    });
    return { id: info.messageId, isSimulated: false };
  }
}

/** Real delivery through Resend's HTTP API. Needs a verified domain to reach other people's inboxes. */
export class ResendEmailProvider implements EmailProvider {
  readonly key = "resend";

  async send(email: OutgoingEmail) {
    const e = env();
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${need("RESEND_API_KEY", e.RESEND_API_KEY)}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: need("EMAIL_FROM", e.EMAIL_FROM), to: [email.to], reply_to: email.replyTo, subject: email.subject, text: email.body }),
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok || !data.id) throw new Error(`Resend refused the message: ${data.message ?? res.status}`);
    return { id: data.id, isSimulated: false };
  }
}
