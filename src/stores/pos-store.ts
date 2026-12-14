"use client";
import { create } from "zustand";
import type { CartEntry } from "@/lib/pos";
import type { CustomerHit, ReceiptData } from "@/server/services/pos";

export type PayMethod = "CASH" | "TRANSFER" | "CARD" | "SPLIT";
export type DiscountUi = { type: "NONE" } | { type: "PERCENT"; value: string } | { type: "FIXED"; value: string };
export type SplitRowUi = { id: number; method: "CASH" | "TRANSFER" | "CARD" | "OTHER"; amount: string };

type State = {
  branchId: string | null;
  lines: CartEntry[];
  customer: CustomerHit | null;
  discount: DiscountUi;
  method: PayMethod;
  tendered: string;
  cardBrand: string;
  cardLast4: string;
  split: SplitRowUi[];
  completed: ReceiptData | null;
  scanOpen: boolean;
  /** Starts a fresh sale for a branch. */
  reset: (branchId: string) => void;
  setLines: (lines: CartEntry[]) => void;
  setCustomer: (c: CustomerHit | null) => void;
  setDiscount: (d: DiscountUi) => void;
  setMethod: (m: PayMethod) => void;
  setTendered: (v: string) => void;
  setCard: (brand: string, last4: string) => void;
  setSplit: (rows: SplitRowUi[]) => void;
  setCompleted: (r: ReceiptData | null) => void;
  setScanOpen: (open: boolean) => void;
};

const blank = { lines: [], customer: null, discount: { type: "NONE" } as DiscountUi, method: "CASH" as PayMethod, tendered: "", cardBrand: "", cardLast4: "", split: [] as SplitRowUi[], completed: null };

/**
 * The open sale. Lives in memory, so it survives switching between "New Sale" and
 * "History & Refunds", but a browser refresh starts a clean sale (nothing half-saved).
 */
export const usePosStore = create<State>()((set) => ({
  branchId: null,
  ...blank,
  scanOpen: false,
  reset: (branchId) => set({ ...blank, branchId }),
  setLines: (lines) => set({ lines }),
  setCustomer: (customer) => set({ customer }),
  setDiscount: (discount) => set({ discount }),
  setMethod: (method) => set({ method }),
  setTendered: (tendered) => set({ tendered }),
  setCard: (cardBrand, cardLast4) => set({ cardBrand, cardLast4 }),
  setSplit: (split) => set({ split }),
  setCompleted: (completed) => set({ completed }),
  setScanOpen: (scanOpen) => set({ scanOpen }),
}));
