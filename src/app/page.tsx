import { BusinessSearch } from "@/components/business/business-search";
import { LatestReports } from "@/components/home/latest-reports";
import { MapCard } from "@/components/home/map-card";
import { QuickChips } from "@/components/home/quick-chips";
import { RegionFacts } from "@/components/home/region-facts";
import { ReviewCta } from "@/components/home/review-cta";
import { ToolCards } from "@/components/home/tool-cards";

/**
 * Home: valor en < 10 s aunque haya pocas reseñas. Mobile sin mapa (LCP);
 * desktop en dos columnas, más ancha que el resto de las páginas.
 */
export default function HomePage() {
  return (
    <div className="lg:mx-[calc(50%-min(35rem,50vw-1rem))] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start lg:gap-10">
      <div className="flex flex-col gap-6">
        <section className="flex flex-col gap-3">
          <h1 className="text-[32px] leading-[36px] font-extrabold tracking-tight">
            Know the job before you take it.
          </h1>
          <p className="text-[15px] leading-[22px] text-muted-foreground">
            Real pay, payslips and 88-day facts from backpackers who worked there.
            Anonymous. Free.
          </p>
          <BusinessSearch />
        </section>
        <ToolCards />
        <QuickChips />
        <RegionFacts />
        <LatestReports />
        <ReviewCta />
      </div>
      <aside aria-label="Map" className="hidden lg:sticky lg:top-6 lg:block">
        <MapCard />
      </aside>
    </div>
  );
}
