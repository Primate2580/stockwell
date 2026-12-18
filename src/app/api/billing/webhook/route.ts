import { validWebhookSignature } from "@/server/adapters/billing";
import { confirmPayment } from "@/server/services/billing";

/** Set this URL in the Paystack dashboard. It activates the plan even if the payer closes the tab. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (!validWebhookSignature(raw, request.headers.get("x-paystack-signature"))) return new Response("Bad signature", { status: 401 });
  try {
    const event = JSON.parse(raw) as { event?: string; data?: { reference?: string } };
    if (event.event === "charge.success" && event.data?.reference) await confirmPayment(event.data.reference);
  } catch (error) {
    console.error("billing webhook failed", error);
    return new Response("Error", { status: 500 }); // Paystack retries
  }
  return new Response("OK");
}
