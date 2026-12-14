"use client";
import * as React from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { formatAxisMoney } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import type { ChartPoint } from "@/server/services/dashboard";

type Range = "7" | "30" | "90";
const options: { value: Range; label: string }[] = [{ value: "7", label: "7D" }, { value: "30", label: "30D" }, { value: "90", label: "90D" }];

function ChartTooltip({ active, payload, label, currency, names }: { active?: boolean; payload?: { dataKey?: string; value?: number }[]; label?: string; currency: string; names: [string, string] }) {
  if (!active || !payload?.length) return null;
  const get = (key: string) => payload.find((p) => p.dataKey === key)?.value ?? 0;
  return (
    <div className="rounded-lg border bg-white px-3 py-2 text-xs shadow-pop">
      <p className="mb-1 font-semibold">{label}</p>
      <p className="flex items-center justify-between gap-6"><span className="text-muted-foreground">{names[0]}</span><span className="tabular font-medium">{formatMoney(get("sales"), { currency })}</span></p>
      <p className="flex items-center justify-between gap-6"><span className="text-muted-foreground">{names[1]}</span><span className="tabular font-medium">{formatMoney(get("profit"), { currency })}</span></p>
    </div>
  );
}

/** Daily gross sales (solid) against estimated gross profit (dashed). The 90 days arrive once; 7D/30D/90D just slice them. */
export function SalesChart({ series, currency, title = "Sales performance", description = "Daily gross sales vs. estimated gross profit", names = ["Gross sales", "Gross profit"], emptyText = "No completed sales in this period yet." }: { series: ChartPoint[]; currency: string; title?: string; description?: string; names?: [string, string]; emptyText?: string }) {
  const [range, setRange] = React.useState<Range>("30");
  const data = React.useMemo(() => series.slice(-Number(range)), [series, range]);
  const hasSales = data.some((p) => p.sales > 0);

  return (
    <Card className="flex flex-col">
      <CardHeader className="p-6 pb-0">
        <div>
          <CardTitle className="text-[18px]">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <SegmentedControl options={options} value={range} onChange={setRange} label="Chart period" size="sm" />
      </CardHeader>
      <div className="px-4 pb-5 pt-4">
        {hasSales ? (
          <div className="h-[215px]" role="img" aria-label={`Line chart of ${names[0].toLowerCase()} and ${names[1].toLowerCase()} for the last ${range} days`}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#00685f" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#00685f" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#e8edf3" strokeDasharray="3 3" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#64748b" }} minTickGap={36} interval="preserveStartEnd" />
                <YAxis width={54} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#64748b" }} tickFormatter={(v: number) => formatAxisMoney(v, currency)} />
                <Tooltip content={<ChartTooltip currency={currency} names={names} />} cursor={{ stroke: "#cbd5e1" }} />
                <Area type="monotone" dataKey="sales" stroke="#00685f" strokeWidth={2} fill="url(#salesFill)" dot={false} activeDot={{ r: 3 }} isAnimationActive={false} />
                <Line type="monotone" dataKey="profit" stroke="#4b6b68" strokeWidth={1.5} strokeDasharray="4 4" dot={false} activeDot={{ r: 3 }} isAnimationActive={false} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="grid h-[215px] place-items-center text-center text-sm text-muted-foreground">{emptyText}</div>
        )}
      </div>
    </Card>
  );
}
