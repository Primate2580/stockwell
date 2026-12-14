import type { ChargeRequest, ChargeResult, PaymentProvider } from "./types";

/**
 * Development payment provider. It records an outcome but moves no money, and every
 * result is flagged isSimulated so the UI and database never present it as a real payment.
 *
 * Cash is "settled" immediately (the cashier holds the notes). Cards and transfers also
 * settle in simulation. To exercise the failure path, use a reference ending in "-FAIL".
 */
export class SimulatedPaymentProvider implements PaymentProvider {
  readonly key = "simulated";

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    if (!Number.isInteger(req.amount) || req.amount <= 0) {
      return { status: "FAILED", provider: this.key, providerRef: null, isSimulated: true, failureReason: "Invalid amount" };
    }
    if (req.simulate === "decline" || req.reference.endsWith("-FAIL")) {
      return { status: "FAILED", provider: this.key, providerRef: null, isSimulated: true, failureReason: "Simulated decline" };
    }
    return { status: "SETTLED", provider: this.key, providerRef: `sim_${req.reference}`, isSimulated: true };
  }
}
