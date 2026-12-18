import { Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { BusinessSearch } from "@/components/business/business-search";

export const metadata: Metadata = {
  title: "Write a review · BackpackerReview",
  robots: { index: false },
};

/**
 * "Write a review" sin negocio elegido (home, nav): primero se elige el lugar y
 * el resultado lleva directo al formulario. El login lo pide el formulario.
 */
export default function NewReviewPage() {
  return (
    <section className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl leading-[30px] font-bold">Which workplace?</h1>
        <p className="text-base text-muted-foreground">
          Search the farm, café, hostel or business you worked at.
        </p>
      </div>
      <BusinessSearch target="review" autoFocus />
      <p className="text-sm text-muted-foreground">
        Can&apos;t find it?{" "}
        <Link
          href="/business/new"
          className="font-semibold text-brand-strong underline-offset-4 hover:underline"
        >
          Add a business
        </Link>
      </p>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Lock strokeWidth={1.75} className="size-3.5" aria-hidden="true" />
        Your name is never shown. Every review is checked automatically.
      </p>
    </section>
  );
}
