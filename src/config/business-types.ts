import type { BusinessType } from "@/generated/prisma/enums";

/** Names and one-line descriptions shown for each business type. Stockwell is walk-in/in-person, not online retail. */
export const businessTypeInfo: Record<BusinessType, { label: string; description: string }> = {
  RETAIL: { label: "Retail & Commerce", description: "Physical shop or point of sale" },
  FOOD_HOSPITALITY: { label: "Food & Hospitality", description: "Cafes, QSR, or dining venues" },
  WHOLESALE: { label: "Wholesale & Distribution", description: "Bulk B2B orders and warehousing" },
  SERVICES: { label: "Services & Agency", description: "Invoicing, retainers, and client billing" },
  MARKETPLACE: { label: "Marketplace", description: "Multiple sellers under one roof" },
  PRINTING_PRESS: { label: "Printing Press", description: "Count and track paper reams by weight" },
};
