"use client";

import { Check, X } from "lucide-react";
import { useEffect, useId, useState } from "react";

import { track } from "@/lib/analytics";
import { MINIMUM_WAGE } from "@/lib/constants";
import { hourlyRate } from "@/lib/format";
import { checkPay, minimumFor, type PayBasis } from "@/lib/pay-check";
import { cn } from "@/lib/utils";

const BASES: { value: PayBasis; label: string }[] = [
  { value: "casual", label: "Casual" },
  { value: "permanent", label: "Full / part-time" },
];

const TRACK_SETTLE_MS = 1500;

/** "1 Jul 2026" */
const effectiveFrom = new Date(MINIMUM_WAGE.effectiveFrom).toLocaleDateString("en-AU", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** Calculadora: no guarda nada; el evento no incluye el monto. */
export function PayCheck() {
  const inputId = useId();
  const [basis, setBasis] = useState<PayBasis>("casual");
  const [rate, setRate] = useState("");
  const result = checkPay(rate, basis);

  useEffect(() => {
    if (result.status === "empty") return;
    const below = result.status === "below";
    const timer = setTimeout(
      () => track("pay_check_used", { basis, below }),
      TRACK_SETTLE_MS,
    );
    return () => clearTimeout(timer);
  }, [basis, result.status]);

  const minLabel = `${hourlyRate(minimumFor(basis))}${basis === "casual" ? " (casual)" : ""}`;

  return (
    <section
      aria-labelledby="pay-check-heading"
      className="flex flex-col gap-3.5 rounded-2xl border border-border bg-card p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 id="pay-check-heading" className="text-lg leading-6 font-bold">
          Check your pay
        </h2>
        <p className="text-sm text-muted-foreground">
          Compare your hourly rate with the national minimum wage for adults.
        </p>
      </div>

      <div
        role="radiogroup"
        aria-label="Contract"
        className="grid grid-cols-2 rounded-full bg-secondary p-1"
      >
        {BASES.map((b) => (
          <button
            key={b.value}
            type="button"
            role="radio"
            aria-checked={basis === b.value}
            onClick={() => setBasis(b.value)}
            className={cn(
              "h-10 rounded-full text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              basis === b.value && "bg-card shadow-card",
            )}
          >
            {b.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={inputId} className="text-sm font-semibold">
          Your hourly pay (before tax)
        </label>
        <div className="flex h-12 items-center gap-1.5 rounded-lg border border-input bg-card px-3.5 focus-within:ring-[3px] focus-within:ring-ring/50">
          <span className="text-muted-foreground" aria-hidden="true">
            $
          </span>
          <input
            id={inputId}
            inputMode="decimal"
            autoComplete="off"
            placeholder="e.g. 28.50"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-base font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground"
          />
          <span className="text-sm font-medium text-muted-foreground">/ hour</span>
        </div>
      </div>

      <div aria-live="polite">
        {result.status === "below" && (
          <div className="flex flex-col gap-1 rounded-xl bg-bad-soft px-3.5 py-3 text-bad">
            <p className="flex items-center gap-1.5 text-sm font-bold">
              <X strokeWidth={2.5} className="size-4" aria-hidden="true" />
              {hourlyRate(result.gap)} below the minimum
            </p>
            <p className="text-xs font-medium">
              The minimum is {minLabel}. Your award may set a higher rate, plus
              penalty rates for weekends and overtime.
            </p>
          </div>
        )}
        {result.status === "ok" && (
          <div className="flex flex-col gap-1 rounded-xl bg-good-soft px-3.5 py-3 text-good">
            <p className="flex items-center gap-1.5 text-sm font-bold">
              <Check strokeWidth={2.5} className="size-4" aria-hidden="true" />
              At or above the minimum
            </p>
            <p className="text-xs font-medium">
              The minimum is {minLabel}. Your award may set a higher rate.
            </p>
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        National minimum wage for adults from {effectiveFrom}. Casual includes
        the 25% casual loading.{" "}
        <a
          href={MINIMUM_WAGE.source}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-brand-strong underline-offset-4 hover:underline"
        >
          Source: Fair Work
        </a>
      </p>
    </section>
  );
}
