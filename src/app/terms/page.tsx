import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { defaultBrand } from "@/config/brand";

export const metadata: Metadata = { title: "Terms of service" };

export default function Page() {
  return (
    <LegalPage title="Terms of service" intro={`The terms for using ${defaultBrand.name}.`}>
      <section><h2>Using the service</h2><p>You must provide accurate information, keep your login details secure, and use {defaultBrand.name} only for lawful business purposes. You are responsible for the activity of the people you invite.</p></section>
      <section><h2>Your data</h2><p>You own the business data you enter. You give us permission to process it in order to provide the service, as described in our privacy policy.</p></section>
      <section><h2>Plans and fees</h2><p>Paid plans are billed as shown on the pricing page. Free trials end after the stated period unless you choose a paid plan.</p></section>
      <section><h2>Availability and liability</h2><p>We work to keep the service available but cannot promise it will be uninterrupted or error-free. To the extent the law allows, our liability is limited as set out in the final version of these terms.</p></section>
    </LegalPage>
  );
}
