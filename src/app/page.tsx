import { Search } from "lucide-react";

import { Button } from "@/components/ui/button";

export default function HomePage() {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-[32px] leading-[38px] font-extrabold">
          Know the job before you take it
        </h1>
        <p className="text-base text-muted-foreground">
          Pay, payslips, unpaid trials and 88 days — here&apos;s what
          backpackers reported about working conditions across Australia.
        </p>
      </div>
      <div className="rounded-2xl border border-border bg-card p-4 shadow-card">
        <p className="text-sm font-semibold">Search is coming soon.</p>
        <p className="text-sm text-muted-foreground">
          We&apos;re setting things up.
        </p>
      </div>
      <Button disabled className="self-start">
        <Search strokeWidth={1.75} />
        Search a business
      </Button>
    </section>
  );
}
