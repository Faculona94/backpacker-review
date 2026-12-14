import { Suspense } from "react";

import { BusinessSearch } from "@/components/business/business-search";
import { LatestReports } from "@/components/home/latest-reports";
import { MapPreview } from "@/components/home/map-preview";
import { PayCheckLink } from "@/components/home/pay-check-link";
import { QuickChips } from "@/components/home/quick-chips";
import { ReviewCta } from "@/components/home/review-cta";

/*
 * Mockup: https://claude.ai/artifact/XREtzr3c6gQgKXMBb6ARBa
 * Desktop: dos filas con las mismas columnas (izq. 560px+ / der. 380px+), así
 * el preview del mapa queda alineado con el aside. En desktop la home sale del
 * max-w-3xl del layout.
 */
const LEFT = "min-w-0 flex-[999_1_560px]";
const RIGHT = "min-w-0 flex-[1_1_380px]";

export default function HomePage() {
  return (
    <div className="flex flex-col gap-8 lg:relative lg:left-1/2 lg:w-[min(72rem,calc(100vw-3rem))] lg:-translate-x-1/2 lg:gap-12 lg:pt-6">
      <section className="flex flex-wrap items-stretch gap-8">
        <div className={`${LEFT} flex flex-col justify-center gap-4 lg:gap-5`}>
          <h1 className="text-[32px] leading-[38px] font-extrabold tracking-tight text-balance lg:text-[52px] lg:leading-[58px]">
            Know the job before you take it.
          </h1>
          <p className="text-sm text-muted-foreground lg:text-lg">
            Real pay, hours and conditions reported by backpackers across Australia.
          </p>
          <BusinessSearch />
          <QuickChips />
        </div>
        <div className={`${RIGHT} hidden lg:block`}>
          <MapPreview />
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-8">
        <div className={LEFT}>
          <Suspense fallback={null}>
            <LatestReports />
          </Suspense>
        </div>
        <aside className={`${RIGHT} flex flex-col gap-4 lg:pt-[46px]`}>
          <ReviewCta />
          <div className="max-lg:order-first">
            <PayCheckLink />
          </div>
        </aside>
      </div>
    </div>
  );
}
