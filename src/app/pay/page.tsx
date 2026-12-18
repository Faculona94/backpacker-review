import type { Metadata } from "next";

import { PayChecker } from "@/components/tools/pay-checker";
import { AWARD_RATES } from "@/lib/constants";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Check my pay: am I paid the legal minimum? · ${SITE_NAME}`,
  description:
    "Hourly or piece rate: see in 10 seconds if your pay in Australia is at least the Fair Work minimum for farm, hospitality or pastoral work. Nothing is saved.",
  alternates: { canonical: "/pay" },
};

/** "1 July 2026" */
function longDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function PayPage() {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl leading-[30px] font-bold">Check my pay</h1>
        <p className="text-base text-muted-foreground">
          Find out in 10 seconds if your pay is legal. Nothing is saved.
        </p>
      </div>
      <PayChecker />
      <p className="text-xs text-muted-foreground">
        Adult minimum rates from {longDate(AWARD_RATES.effectiveFrom)}. Check
        your award and level on{" "}
        <a
          href={AWARD_RATES.source}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-brand-strong underline-offset-4 hover:underline"
        >
          Fair Work
        </a>
        . General info, not legal advice.
      </p>
    </section>
  );
}
