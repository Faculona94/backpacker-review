"use client";

import { Check, PenLine, X } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

import { useSettledTrack } from "@/components/analytics/use-settled-track";
import { ShareLinkButton } from "@/components/tools/share-link-button";
import { Button } from "@/components/ui/button";
import {
  AWARD_IDS,
  AWARD_RATES,
  EMPLOYMENT_BASES,
  type AwardId,
  type EmploymentBasis,
  type PayType,
} from "@/lib/constants";
import { checkPay, nextLevelFor, parseAmount } from "@/lib/pay-check";
import { cn } from "@/lib/utils";

const MODES = [
  { value: "piece", label: "Piece rate" },
  { value: "hourly", label: "Hourly" },
] as const satisfies readonly { value: PayType; label: string }[];

// Orden del prototipo: casual primero (lo más común en backpackers).
const BASES = [...EMPLOYMENT_BASES].reverse();

const AWARDS = AWARD_IDS.map((id) => ({
  value: id,
  label: AWARD_RATES.awards[id].label,
}));

const money = (n: number) => `$${n.toFixed(2)}`;

const focusRing =
  "has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50";

/** Calculadora en vivo; no guarda nada (ni en el server ni en el navegador). */
export function PayChecker() {
  const [mode, setMode] = useState<PayType>("hourly");
  const [basis, setBasis] = useState<EmploymentBasis>("casual");
  const [award, setAward] = useState<AwardId>("horticulture");
  const [hourly, setHourly] = useState("");
  const [perPiece, setPerPiece] = useState("");
  const [perHour, setPerHour] = useState("");

  const result = checkPay({
    mode,
    basis,
    award,
    hourly: parseAmount(hourly),
    perPiece: parseAmount(perPiece),
    piecesPerHour: parseAmount(perHour),
  });

  useSettledTrack(
    "pay_check_used",
    result ? { award, basis, mode, below: result.below } : null,
  );

  const basisLabel = basis === "casual" ? " casual" : "";
  const { name: awardName, source: awardSource } = AWARD_RATES.awards[award];
  const nextLevel = nextLevelFor(award, basis);

  return (
    <div className="flex flex-col gap-5">
      <Segmented
        legend="How are you paid?"
        name="mode"
        options={MODES}
        value={mode}
        onChange={setMode}
      />
      <Segmented
        legend="Type of contract"
        name="basis"
        options={BASES}
        value={basis}
        onChange={setBasis}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">What kind of work?</legend>
        <div className="flex flex-wrap gap-2">
          {AWARDS.map((o) => (
            <label
              key={o.value}
              className={cn(
                "inline-flex h-11 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold",
                focusRing,
                award === o.value
                  ? "border-foreground bg-secondary text-foreground"
                  : "border-input bg-card text-foreground",
              )}
            >
              <input
                type="radio"
                name="award"
                value={o.value}
                checked={award === o.value}
                onChange={() => setAward(o.value)}
                className="sr-only"
              />
              {o.label}
            </label>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Picking or packing → Farm. Café, bar or hostel work → Hospitality.
        </p>
      </fieldset>

      {mode === "hourly" ? (
        <AmountField
          label="Your hourly pay (before tax)"
          prefix="$"
          suffix="/ hour"
          value={hourly}
          onChange={setHourly}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <AmountField
            label="Pay per bin, bucket or kg"
            prefix="$"
            suffix="each"
            value={perPiece}
            onChange={setPerPiece}
          />
          <AmountField
            label="How many per hour?"
            suffix="pieces"
            value={perHour}
            onChange={setPerHour}
          />
        </div>
      )}

      <div aria-live="polite">
        {result && (
          <div
            className={cn(
              "flex flex-col gap-1 rounded-2xl p-4",
              result.below ? "bg-bad-soft text-bad" : "bg-good-soft text-good",
            )}
          >
            <span className="text-sm font-semibold">You earn about</span>
            <span className="text-[40px] leading-none font-extrabold tracking-tight">
              {money(result.rate)}
              <span className="text-lg font-bold">/h</span>
            </span>
            <span className="mt-1 inline-flex items-center gap-1.5 text-base font-bold">
              {result.below ? (
                <X strokeWidth={2.5} className="size-5" aria-hidden="true" />
              ) : (
                <Check strokeWidth={2.5} className="size-5" aria-hidden="true" />
              )}
              {result.below
                ? `${money(result.gap)}/h below the legal minimum`
                : "At or above the legal minimum"}
            </span>
            <span className="text-sm text-foreground/80">
              Minimum: {money(result.minimum)}/h{basisLabel} (
              <a
                href={awardSource}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline underline-offset-2"
              >
                {awardName}
              </a>
              {nextLevel !== null && ", entry level"}).
              {nextLevel !== null &&
                ` After your first months (level 2) it's ${money(nextLevel)}/h${basisLabel}.`}
              {mode === "piece" &&
                " On farms, piece workers must still get at least the hourly minimum."}
            </span>
          </div>
        )}
      </div>

      {result?.below && (
        <div className="flex flex-col gap-2 rounded-2xl border border-border bg-card p-4">
          <span className="text-base font-bold">Was this your job?</span>
          <span className="text-sm text-muted-foreground">
            Add it in 60 sec and warn the next backpacker. Anonymous.
          </span>
          <Button asChild size="lg" className="mt-1 self-start">
            <Link href="/review/new">
              <PenLine strokeWidth={1.75} className="size-5" aria-hidden="true" />
              Add my report
            </Link>
          </Button>
        </div>
      )}

      <ShareLinkButton
        title="Check my pay"
        text="Is your pay legal? Check it in 10 seconds:"
        label="Send to your hostel group"
        path="/pay"
      />
    </div>
  );
}

function Segmented<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div
        className={cn(
          "grid gap-1 rounded-full bg-secondary p-1",
          options.length === 3 ? "grid-cols-3" : "grid-cols-2",
        )}
      >
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex h-10 cursor-pointer items-center justify-center rounded-full text-sm font-semibold",
              focusRing,
              value === o.value
                ? "bg-card text-foreground shadow-sm"
                : "text-muted-foreground",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="sr-only"
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function AmountField({
  label,
  prefix,
  suffix,
  value,
  onChange,
}: {
  label: string;
  prefix?: string;
  suffix: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const invalid = value.trim() !== "" && parseAmount(value) === null;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <div
        className={cn(
          "flex h-12 items-center gap-1 rounded-full border bg-card px-4 focus-within:ring-[3px] focus-within:ring-ring/50",
          invalid ? "border-destructive" : "border-input",
        )}
      >
        {prefix && (
          <span aria-hidden="true" className="text-base font-semibold text-muted-foreground">
            {prefix}
          </span>
        )}
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid || undefined}
          className="min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none placeholder:text-muted-foreground/60"
        />
        <span className="shrink-0 text-sm text-muted-foreground">{suffix}</span>
      </div>
      {invalid && (
        <span className="text-xs font-medium text-destructive">Enter a number, like 30.50</span>
      )}
    </div>
  );
}
