import "server-only";
import { env } from "@/lib/env";
import { LocalStorageProvider } from "./local-storage";
import { SimulatedEmailProvider } from "./simulated-email";
import { ResendEmailProvider, SmtpEmailProvider } from "./mail-providers";
import { SimulatedPaymentProvider } from "./simulated-payment";
import type { EmailProvider, PaymentProvider, StorageProvider } from "./types";

/**
 * The only place that decides which concrete provider is used. To add Paystack, implement
 * PaymentProvider, add "paystack" to the env enum, and return it here.
 */
export function getPaymentProvider(): PaymentProvider {
  switch (env().PAYMENT_PROVIDER) {
    case "simulated":
      return new SimulatedPaymentProvider();
  }
}

export function getEmailProvider(): EmailProvider {
  switch (env().EMAIL_PROVIDER) {
    case "simulated":
      return new SimulatedEmailProvider();
    case "smtp":
      return new SmtpEmailProvider();
    case "resend":
      return new ResendEmailProvider();
  }
}

export function getStorageProvider(): StorageProvider {
  switch (env().STORAGE_PROVIDER) {
    case "local":
      return new LocalStorageProvider();
  }
}

export type { PaymentProvider, EmailProvider, StorageProvider } from "./types";
