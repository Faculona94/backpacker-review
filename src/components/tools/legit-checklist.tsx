"use client";

import { Check, CircleAlert, ExternalLink, X } from "lucide-react";
import { useState } from "react";

import { useSettledTrack } from "@/components/analytics/use-settled-track";
import { ShareLinkButton } from "@/components/tools/share-link-button";
import { LEGIT_FLAGS, type LegitFlag } from "@/lib/constants";
import { legitLevel, reportBadge, type LegitLevel } from "@/lib/legit";
import { cn } from "@/lib/utils";

const LEVEL_COPY: Record<
  LegitLevel,
  { title: string; text: string; className: string }
> = {
  ok: {
    title: "Looks OK",
    text: "No red flags so far. Still get the hourly rate, award and payslips in writing before you start.",
    className: "bg-good-soft text-good",
  },
  ask: {
    title: "Ask before you go",
    text: "Ask the questions below and get the answers in writing. If they won't put it in writing, treat it as a red flag.",
    className: "bg-secondary text-foreground",
  },
  high_risk: {
    title: "High risk",
    text: "These are signs of illegal pay or conditions. Think twice before you start, and call Fair Work on 13 13 94 for free advice.",
    className: "bg-bad-soft text-bad",
  },
};

/** Preguntas generales cuando no hay ningún flag marcado. */
const GENERAL_QUESTIONS: readonly LegitFlag[] = [
  "below_minimum",
  "cash_no_payslip",
  "no_88_days_proof",
];

/**
 * Checklist de red flags. Los flags que ya reportaron reseñas publicadas del
 * negocio buscado llegan marcados (se pueden desmarcar).
 */
export function LegitChecklist({
  reported,
  sharePath,
}: {
  reported: Partial<Record<LegitFlag, number>>;
  sharePath: string;
}) {
  const [checked, setChecked] = useState<ReadonlySet<LegitFlag>>(
    () => new Set(Object.keys(reported) as LegitFlag[]),
  );
  const [touched, setTouched] = useState(false);
  const level = legitLevel(checked);
  useSettledTrack("legit_check_used", touched ? { level } : null);

  function toggle(flag: LegitFlag) {
    setTouched(true);
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(flag)) next.delete(flag);
      else next.add(flag);
      return next;
    });
  }

  const copy = LEVEL_COPY[level];
  const questionFlags = checked.size
    ? LEGIT_FLAGS.filter((f) => checked.has(f.value))
    : LEGIT_FLAGS.filter((f) => GENERAL_QUESTIONS.includes(f.value));

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm text-muted-foreground">
          Tick what applies to the job you&apos;re looking at.
        </legend>
        <ul className="flex flex-col gap-2">
          {LEGIT_FLAGS.map((flag) => {
            const on = checked.has(flag.value);
            const reports = reported[flag.value];
            return (
              <li
                key={flag.value}
                className={cn(
                  "flex flex-col gap-1 rounded-2xl border p-3",
                  on ? "border-bad bg-bad-soft/50" : "border-border bg-card",
                )}
              >
                <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50">
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggle(flag.value)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className={cn(
                      "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border-2",
                      on ? "border-bad bg-bad text-white" : "border-input",
                    )}
                  >
                    {on && <X strokeWidth={3} className="size-4" />}
                  </span>
                  <span className="flex flex-col gap-1">
                    <span className="text-[15px] leading-5 font-semibold">
                      {flag.label}
                    </span>
                    {reports !== undefined && (
                      <span className="self-start rounded-full bg-bad-soft px-2 py-0.5 text-xs font-semibold text-bad">
                        {reportBadge(flag.value, reports)}
                      </span>
                    )}
                  </span>
                </label>
                <p className="pl-9 text-xs text-muted-foreground">
                  {flag.why}{" "}
                  <a
                    href={flag.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 font-semibold text-brand-strong underline-offset-4 hover:underline"
                  >
                    {flag.url.includes("homeaffairs") ? "Home Affairs" : "Fair Work"}
                    <ExternalLink strokeWidth={1.75} className="size-3" aria-hidden="true" />
                  </a>
                </p>
              </li>
            );
          })}
        </ul>
      </fieldset>

      <div aria-live="polite" className={cn("flex flex-col gap-1 rounded-2xl p-4", copy.className)}>
        <span className="inline-flex items-center gap-1.5 text-xl font-extrabold">
          {level === "ok" && <Check strokeWidth={2.5} className="size-6" aria-hidden="true" />}
          {level === "ask" && <CircleAlert strokeWidth={2.5} className="size-6" aria-hidden="true" />}
          {level === "high_risk" && <X strokeWidth={2.5} className="size-6" aria-hidden="true" />}
          {copy.title}
        </span>
        <span className="text-sm">
          {checked.size > 0 &&
            `${checked.size} red flag${checked.size === 1 ? "" : "s"}. `}
          {copy.text}
        </span>
      </div>

      <section aria-labelledby="questions-heading" className="flex flex-col gap-2">
        <h2 id="questions-heading" className="text-lg leading-6 font-bold">
          Ask the employer
        </h2>
        <ul className="flex flex-col gap-1.5">
          {questionFlags.map((f) => (
            <li key={f.value} className="rounded-2xl border border-border bg-card px-4 py-3 text-[15px]">
              “{f.question}”
            </li>
          ))}
        </ul>
      </section>

      <ShareLinkButton
        title="Is it legit?"
        text="Red flags to check before you take a job in Australia:"
        label="Share this checklist"
        path={sharePath}
      />
    </div>
  );
}
