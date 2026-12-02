import { Map as MapIcon } from "lucide-react";
import Link from "next/link";

import { BusinessSearch } from "@/components/business/business-search";
import { Button } from "@/components/ui/button";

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
      <Button asChild variant="outline" className="self-start">
        <Link href="/map">
          <MapIcon strokeWidth={1.75} />
          Explore the map
        </Link>
      </Button>
    </section>
  );
}
