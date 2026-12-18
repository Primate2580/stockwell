import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

/** Subscription checkout (what a business pays the software owner). Separate from the till's payments. */
export interface BillingProvider {
  readonly key: "paystack" | "simulated";
  /** Returns the page to send the payer to. amount is in kobo. */
  initialize(req: { reference: string; amount: number; email: string; slug: string }): Promise<{ url: string }>;
  verify(reference: string): Promise<{ status: "success" | "failed" | "pending"; amount: number; currency: string }>;
}

async function paystack<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`https://api.paystack.co${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${env().PAYSTACK_SECRET_KEY}`, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(20_000),
  });
  const body = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !body?.status || !body.data) throw new Error(`Paystack: ${body?.message ?? res.status}`);
  return body.data;
}

const paystackProvider: BillingProvider = {
  key: "paystack",
  async initialize({ reference, amount, email }) {
    const data = await paystack<{ authorization_url: string }>("/transaction/initialize", {
      method: "POST",
      body: JSON.stringify({ reference, amount, email, currency: "NGN", callback_url: `${env().APP_URL}/api/billing/callback` }),
    });
    return { url: data.authorization_url };
  },
  async verify(reference) {
    const data = await paystack<{ status: string; amount: number; currency: string }>(`/transaction/verify/${encodeURIComponent(reference)}`);
    const status = data.status === "success" ? "success" : data.status === "failed" || data.status === "reversed" ? "failed" : "pending";
    return { status, amount: data.amount, currency: data.currency };
  },
};

const simulatedProvider: BillingProvider = {
  key: "simulated",
  async initialize({ reference, slug }) {
    return { url: `/${slug}/billing/simulate?reference=${encodeURIComponent(reference)}` };
  },
  async verify() {
    return { status: "pending", amount: 0, currency: "NGN" }; // only the development button can complete it
  },
};

/** Null in production without a key: nothing may be "paid" there by simulation. */
export function getBillingProvider(): BillingProvider | null {
  if (env().PAYSTACK_SECRET_KEY) return paystackProvider;
  return process.env.NODE_ENV === "production" ? null : simulatedProvider;
}

/** Paystack signs each webhook body with HMAC-SHA512 of your secret key. */
export function validWebhookSignature(rawBody: string, signature: string | null): boolean {
  const secret = env().PAYSTACK_SECRET_KEY;
  if (!secret || !signature) return false;
  const expected = Buffer.from(createHmac("sha512", secret).update(rawBody).digest("hex"));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
