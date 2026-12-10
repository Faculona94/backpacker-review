import type { Metadata } from "next";
import Link from "next/link";

import { PartnerCard } from "@/components/partners/partner-card";
import { PARTNER_SECTIONS, visiblePartners } from "@/lib/partners";

export const metadata: Metadata = {
  title: "Resources for working holiday makers · BackpackerReview",
  description:
    "Guides for each stage of a working holiday in Australia: bank, SIM and insurance, minimum pay, payslips, the 88 days, tax returns and claiming your super.",
};

export default function ResourcesPage() {
  const sections = PARTNER_SECTIONS.map((section) => ({
    ...section,
    partners: visiblePartners(section.id),
  })).filter((section) => section.partners.length > 0);

  return (
    <section className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl leading-[30px] font-bold">Resources</h1>
        <p className="text-base text-muted-foreground">
          What you need at each stage of your working holiday. Rules change, so
          always check the official source.
        </p>
        <p className="text-sm text-muted-foreground">
          Links marked Affiliate may earn us a commission. Paying never changes,
          hides or reorders reviews.{" "}
          <Link
            href="/how-we-make-money"
            className="font-semibold text-brand-strong underline-offset-4 hover:underline"
          >
            How we make money
          </Link>
        </p>
      </div>
      {sections.map((section) => (
        <section
          key={section.id}
          aria-labelledby={`${section.id}-heading`}
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-0.5">
            <h2
              id={`${section.id}-heading`}
              className="text-lg leading-6 font-bold"
            >
              {section.title}
            </h2>
            <p className="text-sm text-muted-foreground">{section.intro}</p>
          </div>
          <ul className="flex flex-col gap-3">
            {section.partners.map((partner) => (
              <li key={partner.id}>
                <PartnerCard partner={partner} placement="resources" />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  );
}
