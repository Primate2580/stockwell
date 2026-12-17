/**
 * Provider interfaces. Core business logic depends on these, never on a vendor SDK, so
 * Paystack/Flutterwave, Resend and Cloudinary/S3 can be added as new adapters without
 * touching services.
 */

export type PaymentMethodKind = "CASH" | "TRANSFER" | "CARD" | "OTHER";

export type ChargeRequest = {
  businessId: string;
  /** Idempotency key: the same key must never charge twice. */
  reference: string;
  method: PaymentMethodKind;
  /** Integer minor units (kobo). */
  amount: number;
  currency: string;
  customerEmail?: string;
  /** Only the simulated provider reads this: lets testers force a decline. Real providers ignore it. */
  simulate?: "decline";
};

export type ChargeResult = {
  status: "SETTLED" | "PENDING" | "FAILED";
  provider: string;
  providerRef: string | null;
  /** True when no real money moved. Surfaced in the UI and stored on the Payment row. */
  isSimulated: boolean;
  failureReason?: string;
};

export interface PaymentProvider {
  readonly key: string;
  charge(req: ChargeRequest): Promise<ChargeResult>;
}

export type OutgoingEmail = {
  businessId?: string;
  to: string;
  replyTo?: string;
  subject: string;
  body: string;
  kind: "EMAIL_VERIFY" | "PASSWORD_RESET" | "STAFF_INVITE" | "RECEIPT" | "MESSAGE" | "SUPPORT" | "LOW_STOCK" | "OTHER";
};

export interface EmailProvider {
  readonly key: string;
  send(email: OutgoingEmail): Promise<{ id: string; isSimulated: boolean }>;
}

export interface StorageProvider {
  readonly key: string;
  put(key: string, data: Uint8Array, contentType: string): Promise<{ url: string }>;
  get(key: string): Promise<{ data: Uint8Array; contentType: string } | null>;
  delete(key: string): Promise<void>;
}
