import { currencySymbol } from "@/config/locale";

/** (current - previous) / previous as a percentage; null when there is nothing to compare with. */
export function pctChange(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

/** 16.44 -> "+16.4%", -3 -> "-3.0%". */
export function formatSignedPct(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return `${rounded > 0 ? "+" : rounded < 0 ? "-" : ""}${Math.abs(rounded).toFixed(1)}%`;
}

export function formatPct(value: number): string {
  return `${(Math.round(value * 10) / 10).toFixed(1)}%`;
}

/** Chart axis label for an amount in minor units: 600000000 NGN -> "₦6.0M", 450000 -> "₦4.5K". */
export function formatAxisMoney(minor: number, currency: string): string {
  const major = minor / 100;
  const abs = Math.abs(major);
  const symbol = currencySymbol(currency);
  if (abs >= 1e9) return `${symbol}${(major / 1e9).toFixed(1)}B`;
  if (abs >= 1e6) return `${symbol}${(major / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${symbol}${(major / 1e3).toFixed(1)}K`;
  return `${symbol}${Math.round(major)}`;
}

/** "14 mins ago", "2 hours ago", "Yesterday", then "Dec 1". Past dates only. */
export function timeAgo(date: Date, now: Date = new Date(), timeZone = "UTC"): string {
  const seconds = Math.max(0, Math.floor((now.getTime() - date.getTime()) / 1000));
  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "min" : "mins"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const yesterday = new Date(now.getTime() - 86_400_000);
  if (day(date) === day(yesterday)) return "Yesterday";
  return new Intl.DateTimeFormat("en", { timeZone, month: "short", day: "numeric" }).format(date);
}

/** Local calendar day (YYYY-MM-DD) of an instant in a time zone. */
export function localDay(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** The last `count` local days ending today, oldest first, as YYYY-MM-DD. */
export function lastLocalDays(count: number, timeZone: string, now: Date = new Date()): string[] {
  const days: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = localDay(new Date(now.getTime() - i * 86_400_000), timeZone);
    if (days[days.length - 1] !== d) days.push(d);
  }
  return days;
}

/** "2026-12-04" -> "Dec 4" without any time-zone shifting. */
export function shortDayLabel(isoDay: string): string {
  const [y, m, d] = isoDay.split("-").map(Number);
  return new Intl.DateTimeFormat("en", { timeZone: "UTC", month: "short", day: "numeric" }).format(new Date(Date.UTC(y!, m! - 1, d!)));
}

/** "Dec 4, 2026" for today's date in the business time zone. */
export function longDateLabel(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en", { timeZone, month: "short", day: "numeric", year: "numeric" }).format(date);
}
