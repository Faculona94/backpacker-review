import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";

import { PayCheck } from "@/components/rights/pay-check";

export const metadata: Metadata = {
  title: "Know your rights at work · BackpackerReview",
  description:
    "Check your hourly pay against the Australian minimum wage, and the basics on payslips, unpaid trials and piece rates for working holiday makers.",
  alternates: { canonical: "/rights" },
};

/**
 * Resumen de reglas de Fair Work (verificado dic. 2026). Cada item linkea a la
 * fuente oficial: si una regla cambia, actualizar texto y link juntos.
 */
const BASICS = [
  {
    title: "Payslips",
    body: "You should get a payslip within one working day of being paid, even if you're paid in cash.",
    href: "https://www.fairwork.gov.au/pay-and-wages/paying-wages/pay-slips",
  },
  {
    title: "Unpaid trials",
    body: "A trial can only be unpaid if it's a short demonstration of the skills for the job, under supervision. Anything longer must be paid.",
    href: "https://www.fairwork.gov.au/starting-employment/unpaid-work/unpaid-trials",
  },
  {
    title: "Piece rates on farms",
    body: "Under the Horticulture Award, pieceworkers must earn at least the minimum hourly rate for every day they work.",
    href: "https://horticulture.fairwork.gov.au/pay-and-piece-rates",
  },
] as const;

export default function RightsPage() {
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-[34px] font-extrabold tracking-tight">
          Know your rights at work
        </h1>
        <p className="text-base text-muted-foreground">
          Working holiday makers have the same workplace rights as everyone
          else in Australia.
        </p>
      </div>

      <PayCheck />

      <section aria-labelledby="basics-heading" className="flex flex-col gap-3">
        <h2 id="basics-heading" className="text-lg leading-6 font-bold">
          The basics
        </h2>
        <ul className="overflow-hidden rounded-2xl border border-border bg-card">
          {BASICS.map((item) => (
            <li key={item.title} className="border-b border-border last:border-b-0">
              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 px-4 py-3.5 outline-none hover:bg-muted focus-visible:bg-muted"
              >
                <span className="flex flex-1 flex-col gap-1">
                  <span className="text-[15px] font-bold">{item.title}</span>
                  <span className="text-sm text-muted-foreground">{item.body}</span>
                </span>
                <ChevronRight strokeWidth={1.75} className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="sr-only">(opens Fair Work in a new tab)</span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      <a
        href="https://www.fairwork.gov.au"
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-between gap-3 rounded-2xl bg-secondary p-4 outline-none hover:bg-secondary/80 focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <span className="flex flex-col">
          <span className="text-[15px] font-bold">Something not right?</span>
          <span className="text-xs font-medium text-muted-foreground">
            Fair Work Ombudsman · free help · 13 13 94
          </span>
        </span>
        <ChevronRight strokeWidth={1.75} className="size-5 text-muted-foreground" aria-hidden="true" />
      </a>

      <p className="text-xs text-muted-foreground">
        General information, not legal advice. Rules change: always check the
        official source.
      </p>
    </div>
  );
}
