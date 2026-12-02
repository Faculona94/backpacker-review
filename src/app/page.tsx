import { BusinessSearch } from "@/components/business/business-search";

export default function HomePage() {
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-[32px] leading-[38px] font-extrabold tracking-tight">
        Know the job before you take it.
      </h1>
      <p className="text-sm text-muted-foreground">
        Real pay, hours and conditions reported by backpackers across Australia.
      </p>
      <BusinessSearch />
    </section>
  );
}
