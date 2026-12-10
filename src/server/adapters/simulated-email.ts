import "server-only";
import { db } from "@/lib/db";
import type { EmailProvider, OutgoingEmail } from "./types";

/** Writes to the OutboxEmail table instead of sending. View it at /dev/outbox (Phase 4). */
export class SimulatedEmailProvider implements EmailProvider {
  readonly key = "simulated";

  async send(email: OutgoingEmail) {
    const row = await db.outboxEmail.create({
      data: {
        businessId: email.businessId ?? null,
        toEmail: email.to,
        subject: email.subject,
        body: email.body,
        kind: email.kind,
      },
    });
    return { id: row.id, isSimulated: true };
  }
}
