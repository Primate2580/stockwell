/**
 * Sample data for the dev-only component gallery and layout preview (/dev/*).
 * Real screens read from the database through services; nothing here ships to users.
 */
export const devBusiness = { name: "Kora Apparel Ltd", subtitle: "Victoria Island · NGN" };

export const devBranches = [
  { id: "vi", name: "Lagos Main Showroom" },
  { id: "ikj", name: "Ikeja City Mall Branch" },
  { id: "abj", name: "Abuja Hub" },
];

export const devBadges = { orders: { count: 19 }, notifications: { dot: true } };

export const devKpis = [
  { label: "Total sales", value: "₦142,850,400", hint: "30-day cumulative gross", badge: { text: "+16.4%" } },
  { label: "Today's revenue", value: "₦2,485,200", hint: "+11.8% vs. yesterday", badge: { text: "84 orders" } },
  { label: "Total expenses", value: "₦38,410,000", hint: "Stock, logistics & payroll", badge: { text: "30d", tone: "neutral" as const } },
  { label: "Estimated profit", value: "₦104,440,400", hint: "Net after operating costs", badge: { text: "73.1%" }, valueTone: "brand" as const },
];

export type DevProduct = {
  id: string; name: string; detail: string; sku: string; barcode: string; category: string; supplier: string;
  sell: number; cost: number; stock: number; min: number;
};

export const devProducts: DevProduct[] = [
  { id: "1", name: "Adire Linen Shirt", detail: "Hand-dyed cotton · Sizes M, L, XL · Indigo", sku: "KRA-104", barcode: "615110004821", category: "Apparel", supplier: "Kano Textiles Ltd", sell: 28500, cost: 17100, stock: 6, min: 15 },
  { id: "2", name: "Lagos Leather Slides", detail: "Full-grain cowhide · EU 40-45 · Espresso", sku: "KRA-188", barcode: "615110004902", category: "Footwear", supplier: "Aba Leather Guild", sell: 24000, cost: 13200, stock: 48, min: 12 },
  { id: "3", name: "Tailored Chino Trouser", detail: "Stretch twill · Waist 30-36 · Sand", sku: "KRA-312", barcode: "615110005114", category: "Apparel", supplier: "Kano Textiles Ltd", sell: 34000, cost: 22100, stock: 0, min: 10 },
  { id: "4", name: "Woven Market Tote", detail: "Natural raffia & leather strap · One size", sku: "KRA-209", barcode: "615110004988", category: "Accessories", supplier: "Ogun Craft Co-op", sell: 19000, cost: 11020, stock: 31, min: 10 },
];
