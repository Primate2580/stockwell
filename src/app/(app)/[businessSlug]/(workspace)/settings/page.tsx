import { BusinessSettingsForm, PasswordForm, ProfileForm, SettingsSection, TaxSettingsForm } from "@/components/admin/settings-forms";
import { Topbar, TopbarTitle } from "@/components/layout/topbar";
import { getTenant } from "@/server/auth/context";
import { can } from "@/server/auth/permissions";
import { getProfileSettings, getSettingsPage } from "@/server/services/admin";

export const metadata = { title: "Settings" };
export const dynamic = "force-dynamic";

/** Everyone can edit their own profile and password; business and tax settings need the settings permission. */
export default async function Page({ params }: { params: Promise<{ businessSlug: string }> }) {
  const { businessSlug } = await params;
  const { ctx, business } = await getTenant(businessSlug);
  const manage = can(ctx, "settings.manage");
  const page = manage ? await getSettingsPage(ctx) : null;
  const profile = page ? page.profile : await getProfileSettings(ctx);

  return (
    <>
      <Topbar left={<TopbarTitle>Settings</TopbarTitle>} />
      <main className="mx-auto max-w-3xl space-y-6 p-6">
        {page ? (
          <>
            <SettingsSection title="Business" description="How your business appears across the app and on receipts.">
              <BusinessSettingsForm slug={business.slug} currencyLocked={page.currencyLocked} initial={{ name: page.business.name, brandName: page.business.brandName, registrationNumber: page.business.registrationNumber, businessType: page.business.businessType, country: page.business.country, currency: page.business.currency, timezone: page.business.timezone }} />
            </SettingsSection>
            <SettingsSection title="Tax and receipts" description="The tax added at the point of sale and the message printed on receipts.">
              <TaxSettingsForm slug={business.slug} initial={{ taxName: page.business.taxName, taxRate: page.business.taxRate, taxInclusive: page.business.taxInclusive, receiptFooter: page.business.receiptFooter }} />
            </SettingsSection>
          </>
        ) : null}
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
