import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { defaultBrand } from "@/config/brand";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Page() {
  return (
    <LegalPage title="Privacy policy" intro={`How ${defaultBrand.legalName} handles personal and business information.`}>
      <section><h2>What we collect</h2><ul><li>Account details such as your name, work email and phone number.</li><li>Business records you enter: products, stock, customers, suppliers, orders, payments and expenses.</li><li>Requests you send us through our contact form.</li><li>Basic technical data such as IP address and browser, used for security and abuse prevention.</li></ul></section>
      <section><h2>How we use it</h2><p>To provide and secure the service, to respond to your requests, and to improve the product. Each business&apos;s data is kept separate and is only visible to people that business has authorised.</p></section>
      <section><h2>Sharing</h2><p>We do not sell personal information. We share data only with service providers that help us run the product, under appropriate safeguards, and where the law requires it.</p></section>
      <section><h2>Retention and your rights</h2><p>We keep information for as long as your account is active and as needed for legal and accounting purposes. You can ask us to access, correct or delete your personal information by contacting {defaultBrand.supportEmail}.</p></section>
    </LegalPage>
  );
}
