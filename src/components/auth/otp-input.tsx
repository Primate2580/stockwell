"use client";
import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Six one-digit boxes behind one string value. Typing moves forward, Backspace moves back,
 * arrow keys move, and pasting a code fills every box. Works with browser one-time-code autofill.
 */
export function OtpInput({
  value, onChange, length = 6, disabled, invalid, autoFocus, label = "Verification code",
}: { value: string; onChange: (value: string) => void; length?: number; disabled?: boolean; invalid?: boolean; autoFocus?: boolean; label?: string }) {
  const refs = React.useRef<(HTMLInputElement | null)[]>([]);
  const focusAt = (i: number) => refs.current[Math.max(0, Math.min(length - 1, i))]?.focus();

  const typeDigit = (i: number, raw: string) => {
    const digit = raw.replace(/\D/g, "").slice(-1);
    if (!digit) return;
    // Only fill the next free box; clicking a later empty box still appends in order.
    const at = Math.min(i, value.length);
    onChange((value.slice(0, at) + digit + value.slice(at + 1)).slice(0, length));
    focusAt(at + 1);
  };

  const onKeyDown = (i: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      e.preventDefault();
      if (value[i]) onChange(value.slice(0, i) + value.slice(i + 1));
      else if (i > 0) { onChange(value.slice(0, i - 1) + value.slice(i)); focusAt(i - 1); }
    } else if (e.key === "ArrowLeft") { e.preventDefault(); focusAt(i - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); focusAt(i + 1); }
  };

  const onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const digits = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, length);
    if (!digits) return;
    e.preventDefault();
    onChange(digits);
    focusAt(digits.length >= length ? length - 1 : digits.length);
  };

  return (
    <div role="group" aria-label={label} className="grid grid-cols-6 gap-2.5">
      {Array.from({ length }, (_, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          value={value[i] ?? ""}
          onChange={(e) => typeDigit(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          onPaste={onPaste}
          onFocus={(e) => e.target.select()}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          autoFocus={autoFocus && i === 0}
          disabled={disabled}
          aria-label={`${label}, digit ${i + 1} of ${length}`}
          aria-invalid={invalid || undefined}
          className={cn(
            "h-[46px] w-full rounded-md border bg-white text-center font-display text-lg font-medium text-foreground shadow-card transition-colors",
            "focus-visible:border-brand focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring/25 disabled:opacity-60",
            invalid ? "border-danger-fg" : "border-input",
          )}
        />
      ))}
    </div>
  );
}
