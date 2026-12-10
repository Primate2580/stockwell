import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { defaultBrand } from "@/config/brand";

export const metadata: Metadata = { title: "Security" };

export default function Page() {
  return (
    <LegalPage title="Security" intro={`How ${defaultBrand.name} is designed to protect your business data.`}>
      <section><h2>Separation between businesses</h2><p>Every record belongs to one business, and the database itself rejects links between records of different businesses.</p></section>
      <section><h2>Access control</h2><ul><li>Roles for owners, admins, managers, cashiers and finance staff.</li><li>Branch-level restrictions for people who should only see one location.</li><li>Permissions are checked on the server for every request, not just hidden in the interface.</li></ul></section>
      <section><h2>Accounts and passwords</h2><p>Passwords are stored only as salted hashes and are never readable by our staff.</p></section>
      <section><h2>Accountability</h2><p>Important actions are written to an audit log so you can see who changed what, and when.</p></section>
      <section><h2>Reporting a concern</h2><p>If you believe you have found a security issue, email {defaultBrand.supportEmail}.</p></section>
    </LegalPage>
  );
}
