"use client";
import * as React from "react";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { useQueryUpdater } from "@/lib/use-query-updater";

const options = [
  { value: "all", label: "All" }, { value: "SETTLED", label: "Settled" }, { value: "PENDING", label: "Pending" }, { value: "FAILED", label: "Failed" }, { value: "REFUNDED", label: "Refunded" },
] as const;

export function PaymentStatusFilter({ value }: { value: (typeof options)[number]["value"] }) {
  const { update } = useQueryUpdater();
  return <SegmentedControl label="Payment status" size="sm" value={value} onChange={(v) => update({ status: v === "all" ? null : v })} options={[...options]} />;
}
