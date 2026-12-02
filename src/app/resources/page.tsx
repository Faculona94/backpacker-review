import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Resources for working holiday makers · BackpackerReview",
  description:
    "Official guides on minimum pay, piece rates, payslips, unpaid trials, the 88 days of specified work and getting unpaid wages back in Australia.",
};

type Resource = { title: string; body: string; href: string; source: string };

const SECTIONS: { heading: string; items: Resource[] }[] = [
  {
    heading: "Pay and your rights",
    items: [
      {
        title: "Visa holders have the same workplace rights",
        body: "Working holiday makers get the same minimum pay and conditions as any other employee doing the same job.",
        href: "https://www.fairwork.gov.au/find-help-for/visa-holders-migrants",
        source: "Fair Work Ombudsman",
      },
      {
        title: "Check your minimum pay rate",
        body: "The Pay and Conditions Tool calculates the minimum rate for your job, including casual loading, weekends and overtime.",
        href: "https://calculate.fairwork.gov.au/",
        source: "Fair Work Ombudsman",
      },
      {
        title: "Piece rates in horticulture",
        body: "Piece rates must let an average competent worker earn at least 15% above the minimum hourly rate, and you must be paid at least the hourly rate for the hours you work.",
        href: "https://horticulture.fairwork.gov.au/pay-and-piece-rates",
        source: "Fair Work Ombudsman",
      },
    ],
  },
  {
    heading: "Payslips and trials",
    items: [
      {
        title: "Payslips are required, even when paid in cash",
        body: "Employers must give you a payslip within one working day of pay day.",
        href: "https://www.fairwork.gov.au/workplace-problems/common-workplace-problems/im-not-getting-pay-slips",
        source: "Fair Work Ombudsman",
      },
      {
        title: "When a trial has to be paid",
        body: "An unpaid trial is only allowed for as long as it takes to show the skills for the job, under direct supervision. Anything more must be paid.",
        href: "https://www.fairwork.gov.au/starting-employment/before-starting-employment",
        source: "Fair Work Ombudsman",
      },
    ],
  },
  {
    heading: "88 days (specified work)",
    items: [
      {
        title: "What counts as specified work",
        body: "Which jobs, postcodes and days count towards a second or third Working Holiday visa. Specified work must be paid. Rules are changing from 1 March 2027, so check this page for the current number of days.",
        href: "https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/work-holiday-417/specified-work",
        source: "Department of Home Affairs",
      },
    ],
  },
  {
    heading: "Getting unpaid wages back",
    items: [
      {
        title: "Ask the Fair Work Ombudsman for help",
        body: "Free help with underpayments, unpaid wages and missing entitlements. You can also call 13\u00a013\u00a094.",
        href: "https://www.fairwork.gov.au/workplace-problems/fixing-a-workplace-problem/get-our-help-with-a-workplace-problem",
        source: "Fair Work Ombudsman",
      },
      {
        title: "Tip off Fair Work anonymously",
        body: "Report a business without giving your name. This doesn't recover your own pay, but helps Fair Work target workplaces.",
        href: "https://www.fairwork.gov.au/workplace-problems/fixing-a-workplace-problem/get-our-help-with-a-workplace-problem/anonymous-reporting/report-a-problem-without-telling-us-who-you-are-easy-read",
        source: "Fair Work Ombudsman",
      },
    ],
  },
  {
    heading: "Tax and super",
    items: [
      {
        title: "Tax, TFN and super for working holiday makers",
        body: "Get a free tax file number so you aren't taxed at the top rate, check your super is being paid, and claim it when you leave Australia.",
        href: "https://www.ato.gov.au/individuals-and-families/coming-to-australia-or-going-overseas/coming-to-australia/working-holiday-makers",
        source: "Australian Taxation Office",
      },
    ],
  },
];

export default function ResourcesPage() {
  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl leading-[30px] font-bold">Resources</h1>
        <p className="text-base text-muted-foreground">
          Official guides on pay and working conditions in Australia. Rules
          change, so always check the source.
        </p>
      </div>
      {SECTIONS.map((section) => (
        <section key={section.heading} className="flex flex-col gap-3">
          <h2 className="text-lg leading-6 font-bold">{section.heading}</h2>
          <ul className="flex flex-col gap-3">
            {section.items.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col gap-1 rounded-2xl border border-border bg-card p-4 hover:border-foreground/30"
                >
                  <span className="flex items-start justify-between gap-2 text-base font-bold">
                    {item.title}
                    <ExternalLink
                      strokeWidth={1.75}
                      className="mt-1 size-4 shrink-0 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {item.body}
                  </span>
                  <span className="text-xs font-semibold text-brand-strong">
                    {item.source}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
