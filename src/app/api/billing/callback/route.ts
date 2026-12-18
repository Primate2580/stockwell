import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { confirmPayment } from "@/server/services/billing";

/** Paystack sends the payer back here. The result is verified with Paystack, not taken from the URL. */
export async function GET(request: Request) {
  const reference = new URL(request.url).searchParams.get("reference") ?? "";
  try {
    const outcome = reference ? await confirmPayment(reference) : null;
    if (outcome) return NextResponse.redirect(`${env().APP_URL}/${outcome.slug}/billing?paid=${outcome.paid ? "1" : "0"}`);
  } catch (error) {
    console.error("billing callback failed", error);
  }
  return NextResponse.redirect(`${env().APP_URL}/login`);
}
