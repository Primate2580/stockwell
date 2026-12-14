/**
 * Countries and currencies offered during onboarding. This is configuration, not business logic:
 * add a row to support another market. Nothing else in the app assumes Nigeria.
 */
export type CountryOption = {
  code: string;
  name: string;
  currency: string;
  timezone: string;
  /** Default sales-tax setup for a new business in this country. Editable later in Settings. */
  tax: { name: string; rate: number };
};

export const countries: CountryOption[] = [
  { code: "NG", name: "Nigeria", currency: "NGN", timezone: "Africa/Lagos", tax: { name: "VAT", rate: 7.5 } },
  { code: "GH", name: "Ghana", currency: "GHS", timezone: "Africa/Accra", tax: { name: "VAT", rate: 0 } },
  { code: "KE", name: "Kenya", currency: "KES", timezone: "Africa/Nairobi", tax: { name: "VAT", rate: 0 } },
  { code: "ZA", name: "South Africa", currency: "ZAR", timezone: "Africa/Johannesburg", tax: { name: "VAT", rate: 0 } },
  { code: "GB", name: "United Kingdom", currency: "GBP", timezone: "Europe/London", tax: { name: "VAT", rate: 0 } },
  { code: "US", name: "United States", currency: "USD", timezone: "America/New_York", tax: { name: "Sales tax", rate: 0 } },
];

export type CurrencyOption = { code: string; label: string };

export const currencies: CurrencyOption[] = [
  { code: "NGN", label: "NGN (₦) — Nigerian Naira" },
  { code: "GHS", label: "GHS (GH₵) — Ghanaian Cedi" },
  { code: "KES", label: "KES (KSh) — Kenyan Shilling" },
  { code: "ZAR", label: "ZAR (R) — South African Rand" },
  { code: "GBP", label: "GBP (£) — Pound Sterling" },
  { code: "USD", label: "USD ($) — US Dollar" },
];

export const DEFAULT_COUNTRY = "NG";
export const DEFAULT_CURRENCY = "NGN";

export const countryCodes = countries.map((c) => c.code) as [string, ...string[]];
export const currencyCodes = currencies.map((c) => c.code) as [string, ...string[]];

export function countryByCode(code: string): CountryOption | undefined {
  return countries.find((c) => c.code === code);
}

/** Tax defaults for a new business. Unknown countries get no tax rather than a guessed rate. */
export function defaultTaxFor(code: string): { name: string; rate: number } {
  return countryByCode(code)?.tax ?? { name: "Tax", rate: 0 };
}

export function timezoneFor(code: string): string {
  return countryByCode(code)?.timezone ?? "UTC";
}

/** "NGN" -> "₦", "USD" -> "$". Falls back to the code itself. */
export function currencySymbol(currency: string, locale = "en"): string {
  try {
    const part = new Intl.NumberFormat(locale, { style: "currency", currency, currencyDisplay: "narrowSymbol" })
      .formatToParts(0)
      .find((p) => p.type === "currency");
    return part?.value ?? currency;
  } catch {
    return currency;
  }
}
