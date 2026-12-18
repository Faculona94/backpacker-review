import { Check, MapPin } from "lucide-react";
import { cookies, headers } from "next/headers";
import { Suspense } from "react";

import { setHomeRegion } from "@/app/actions";
import { HOME_REGION_COOKIE, PILOT_REGIONS, type PilotRegion } from "@/lib/constants";
import {
  pickRegion,
  regionFactTiles,
  regionGoal,
  type RegionFacts as Facts,
} from "@/lib/region-facts";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createPublicClient } from "@/lib/supabase/public";
import { cn } from "@/lib/utils";

const EMPTY: Facts = { reports: 0, payslip: 0, cash_no_receipt: 0, counts_88: 0 };

const cardClass = "flex flex-col gap-3 rounded-2xl border border-border bg-card p-4";

/** "This month in <región>": conteos del mes + barra de meta. */
export function RegionFacts() {
  return (
    <Suspense fallback={<div className={cn(cardClass, "h-[166px]")} aria-hidden="true" />}>
      <RegionFactsCard />
    </Suspense>
  );
}

function coord(value: string | null): number | null {
  if (value === null) return null;
  const n = Number.parseFloat(value);
  return Number.isFinite(n) ? n : null;
}

async function RegionFactsCard() {
  if (!getSupabaseEnv()) return null;
  const [cookieStore, h] = await Promise.all([cookies(), headers()]);
  // Ubicación aproximada por IP (headers de Vercel): sin pedir permisos.
  const region = pickRegion({
    chosen: cookieStore.get(HOME_REGION_COOKIE)?.value,
    lat: coord(h.get("x-vercel-ip-latitude")),
    lng: coord(h.get("x-vercel-ip-longitude")),
  });

  const { data } = await createPublicClient().rpc("region_facts", {
    p_lat: region.lat,
    p_lng: region.lng,
    p_radius_m: region.radiusM,
    p_tz: region.timeZone,
  });
  const facts = data?.[0] ?? EMPTY;
  const tiles = regionFactTiles(facts);
  const goal = regionGoal(facts.reports);

  return (
    <section aria-labelledby="region-heading" className={cardClass}>
      <div className="flex items-center justify-between gap-3">
        <h2
          id="region-heading"
          className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-muted-foreground uppercase"
        >
          <MapPin strokeWidth={1.75} className="size-4" aria-hidden="true" />
          This month in {region.label}
        </h2>
        <RegionPicker current={region} />
      </div>
      {tiles && (
        <ul className="grid grid-cols-3 gap-2 text-center">
          {tiles.map((t) => (
            <li key={t.label} className="flex flex-col gap-0.5 rounded-xl bg-background px-1 py-2.5">
              <span
                className={cn(
                  "text-lg font-extrabold",
                  t.tone === "good" && "text-good",
                  t.tone === "bad" && "text-bad",
                )}
              >
                {t.value}
              </span>
              <span className="text-[11px] leading-tight font-medium text-muted-foreground">
                {t.label}
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-col gap-1.5">
        <div className="flex justify-between text-xs font-semibold">
          <span>{goal.label}</span>
          <span className="text-muted-foreground">this month&apos;s goal</span>
        </div>
        <div
          role="progressbar"
          aria-label={`${goal.label} this month`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={goal.percent}
          className="h-2 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-primary" style={{ width: `${goal.percent}%` }} />
        </div>
      </div>
    </section>
  );
}

/** "Change": lista de regiones piloto sin JS (details + Server Action). */
function RegionPicker({ current }: { current: PilotRegion }) {
  return (
    <details className="relative">
      <summary className="cursor-pointer list-none rounded-full text-xs font-semibold text-brand-strong outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
        Change<span className="sr-only"> region</span>
      </summary>
      <form
        action={setHomeRegion}
        className="absolute right-0 z-10 mt-2 flex w-48 flex-col rounded-2xl border border-border bg-card p-1 shadow-card"
      >
        {PILOT_REGIONS.map((r) => {
          const selected = r.value === current.value;
          return (
            <button
              key={r.value}
              type="submit"
              name="region"
              value={r.value}
              aria-pressed={selected}
              className="flex min-h-11 items-center justify-between rounded-xl px-3 text-left text-sm font-semibold outline-none hover:bg-muted focus-visible:bg-muted"
            >
              {r.label}
              {selected && (
                <Check strokeWidth={2} className="size-4 text-primary" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </form>
    </details>
  );
}
