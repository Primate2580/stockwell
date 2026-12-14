import { redirect } from "next/navigation";
import { BusinessSettingsForm, PasswordForm, ProfileForm, SettingsSection, TaxSettingsForm } from "@/components/admin/settings-forms";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { defaultSegment } from "@/server/auth/nav-access";
import { getSettingsPage } from "@/server/services/admin";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  if (!can(ctx, "settings.manage")) redirect(`/${businessSlug}/${defaultSegment(ctx)}`);
  const { business: b, profile, currencyLocked } = await getSettingsPage(ctx);

  return (
    <>
      <Topbar left={<TopbarTitle>Settings</TopbarTitle>} />
      <main className="mx-auto max-w-3xl space-y-6 p-6">
        <SettingsSection title="Business" description="How your business appears across the app and on receipts.">
          <BusinessSettingsForm slug={business.slug} currencyLocked={currencyLocked} initial={{ name: b.name, brandName: b.brandName, registrationNumber: b.registrationNumber, businessType: b.businessType, country: b.country, currency: b.currency, timezone: b.timezone }} />
        </SettingsSection>
        <SettingsSection title="Tax and receipts" description="The tax added at the point of sale and the message printed on receipts.">
          <TaxSettingsForm slug={business.slug} initial={{ taxName: b.taxName, taxRate: b.taxRate, taxInclusive: b.taxInclusive, receiptFooter: b.receiptFooter }} />
        </SettingsSection>
        <SettingsSection title="Your profile" description="Your own details. Other team members see your name on sales and stock records.">
          <ProfileForm slug={business.slug} email={profile.email} initial={{ firstName: profile.firstName, lastName: profile.lastName, phone: profile.phone }} />
        </SettingsSection>
        <SettingsSection title="Password" description="Use a long password you do not use anywhere else.">
          <PasswordForm slug={business.slug} />
        </SettingsSection>
      </main>
    </>
  );
}
