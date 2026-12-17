import "server-only";
import { env } from "@/lib/env";
import { defaultBrand } from "@/config/brand";
import { businessTypeInfo } from "@/config/business-types";
import { currencySymbol, defaultTaxFor, timezoneFor } from "@/config/locale";
import type { OnboardingTaskKey } from "@/generated/prisma/enums";
import { assertCan, type TenantContext } from "@/server/auth/permissions";
import { roleLabels } from "@/config/roles";
import { isUniqueViolation } from "@/lib/db-errors";
import { branchCode } from "@/lib/slug";
import { getEmailProvider } from "@/server/adapters";
import { generateToken, hashInviteToken } from "@/server/auth/tokens";
import { onboardingRepository } from "@/server/repositories/onboarding";
import type { RequestMeta } from "@/server/http/meta";
import { nonEmptyInvites, nonEmptyProducts, onboardingSchema, splitCityState } from "@/server/validation/onboarding";
import { zodFieldErrors } from "@/server/validation/errors";
import { fail, type ActionResult } from "./result";

export async function completeOnboarding(
  user: { id: string; email: string },
  input: unknown,
  meta: RequestMeta,
): Promise<ActionResult<{ slug: string }>> {
  const parsed = onboardingSchema.safeParse(input);
  if (!parsed.success) return fail("Some details need fixing. Go back and check each step.", { fieldErrors: zodFieldErrors(parsed.error) });
  const { profile, branch, invites, products, papers } = parsed.data;
  const press = profile.businessType === "PRINTING_PRESS";

  // Double submit / back button: if they already have a business, do not create a second one.
  const existing = await onboardingRepository.firstActiveBusinessSlug(user.id);
  if (existing) return { ok: true, slug: existing };

  const inviteRows = nonEmptyInvites(invites).filter((i) => i.email !== user.email);
  const productRows = press ? [] : nonEmptyProducts(products);
  const paperRows = press ? papers.filter((p) => p.gsm).map((p) => ({ gsm: Number(p.gsm), size: p.size, reams: Number(p.reams || 0), lowAt: p.lowAt ? Number(p.lowAt) : 10 })) : [];
  const place = splitCityState(branch.cityState);
  const tax = defaultTaxFor(profile.country);
  const secret = env().SESSION_SECRET;
  const invitesWithTokens = inviteRows.map((i) => ({ email: i.email, role: i.role, token: generateToken() }));

  let created: { businessId: string; slug: string };
  try {
    created = await onboardingRepository.createBusinessWithSetup({
      ownerId: user.id,
      business: {
        name: profile.name,
        registrationNumber: profile.registrationNumber || null,
        businessType: profile.businessType,
        country: profile.country,
        currency: profile.currency,
        timezone: timezoneFor(profile.country),
        taxName: tax.name,
        taxRate: tax.rate,
      },
      branch: { name: branch.name, code: branchCode(branch.name), city: place.city, state: place.state },
      invites: invitesWithTokens.map((i) => ({ email: i.email, role: i.role, tokenHash: hashInviteToken(i.token, secret) })),
      products: productRows.map((p) => ({ name: p.name, sku: p.sku, price: p.price, stock: p.stock === "" ? 0 : Number(p.stock) })),
      papers: paperRows,
      tasks: {
        BUSINESS_PROFILE: true,
        BRANCH_AND_STAFF: true,
        INITIAL_INVENTORY: productRows.length + paperRows.length > 0,
        BANK_ACCOUNT: false,
        KYC_VERIFICATION: false,
        TEST_PAYMENT: false,
      },
      ipAddress: meta.ipAddress,
    });
  } catch (error) {
    if (isUniqueViolation(error, "sku")) return fail("One of the SKUs is already in use. Make each SKU unique.");
    console.error("completeOnboarding failed", error);
    return fail("We could not finish setting up your workspace. Nothing was saved. Please try again.");
  }

  // After the commit: invitation emails. Simulated in development; a failure here must not undo the workspace.
  const mailer = getEmailProvider();
  for (const invite of invitesWithTokens) {
    try {
      await mailer.send({
        businessId: created.businessId,
        to: invite.email,
        kind: "STAFF_INVITE",
        subject: `You have been invited to ${profile.name} on ${defaultBrand.name}`,
        body: `You have been invited to join ${profile.name} as ${roleLabels[invite.role]}.\n\nCreate an account with this email address at ${env().APP_URL}/sign-up and verify it. You will be added to the business automatically.\n\nThe invitation expires in 7 days.`,
      });
    } catch (error) {
      console.error("invitation email failed", error);
    }
  }

  return { ok: true, slug: created.slug };
}

/* ───────────── "Get started" checklist ───────────── */

export type ChecklistItem = {
  key: OnboardingTaskKey;
  title: string;
  detail: string;
  done: boolean;
  action: string;
  /** Path segment under the business when the action is a real page today; otherwise the action is disabled. */
  href?: string;
  primary?: boolean;
};

export async function getOnboardingChecklist(ctx: TenantContext, currency: string): Promise<{ items: ChecklistItem[]; completed: number }> {
  assertCan(ctx, "settings.manage");
  const data = await onboardingRepository.getChecklist(ctx.businessId);
  const press = data.business?.businessType === "PRINTING_PRESS";
  const done = new Set(data.tasks.filter((t) => t.completedAt).map((t) => t.key));
  const type = data.business ? businessTypeInfo[data.business.businessType].label : "";
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

  const items: ChecklistItem[] = [
    { key: "BUSINESS_PROFILE", title: `Business profile & ${currency} currency`, detail: `${data.business?.name ?? ""} · ${type}`, done: done.has("BUSINESS_PROFILE"), action: "Edit profile" },
    { key: "BRANCH_AND_STAFF", title: "Primary branch & staff invites", detail: `${data.branchName ?? "No branch yet"} · ${plural(data.inviteCount, "team member", "team members")} invited`, done: done.has("BRANCH_AND_STAFF"), action: "Set up branch" },
    { key: "INITIAL_INVENTORY", title: press ? "Paper stock added" : "Initial inventory added", detail: press ? plural(data.paperCount, "paper type", "paper types") + " being tracked" : `${plural(data.productCount, "starter SKU", "starter SKUs")} active in catalog`, done: done.has("INITIAL_INVENTORY"), action: press ? "Add paper" : "Add products", href: press ? "paper" : "inventory", primary: true },
    { key: "BANK_ACCOUNT", title: "Link your settlement bank account", detail: "Add a business bank account so payouts can be recorded against it.", done: done.has("BANK_ACCOUNT"), action: "Add bank account", primary: true },
    { key: "KYC_VERIFICATION", title: "Submit KYC / CAC verification", detail: "Upload your CAC certificate and director ID to verify your business.", done: done.has("KYC_VERIFICATION"), action: "Verify business" },
    { key: "TEST_PAYMENT", title: `Run a ${currencySymbol(currency)}100 test payment`, detail: "Confirm your POS terminal records a payment as expected.", done: done.has("TEST_PAYMENT"), action: "Test checkout" },
  ];
  if (press) items.splice(items.findIndex((i) => i.key === "TEST_PAYMENT"), 1);
  return { items, completed: items.filter((i) => i.done).length };
}
