import { notFound } from "next/navigation";
import { SimulatePay } from "@/components/billing";
import { getBillingProvider } from "@/server/adapters/billing";

export default async function Page({ params, searchParams }: { params: Promise<{ businessSlug: string }>; searchParams: Promise<{ reference?: string }> }) {
  const { businessSlug } = await params;
  const { reference } = await searchParams;
  if (getBillingProvider()?.key !== "simulated" || !reference) notFound();
  return (
    <main className="mx-auto max-w-md space-y-4 p-10">
      <h1 className="font-display text-xl font-medium">Simulated checkout</h1>
      <p className="text-[13px] text-muted-foreground">Development only. No money moves. With a Paystack key in .env you would see Paystack here.</p>
      <SimulatePay slug={businessSlug} reference={reference} />
    </main>
  );
}
