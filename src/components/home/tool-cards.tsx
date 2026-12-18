import { ArrowRight, Calculator, ShieldAlert } from "lucide-react";

import { TrackedLink } from "@/components/analytics/tracked-link";

/** `/pay` y `/legit` llegan en la Fase 8.7; hasta entonces, `/resources`. */
const PAY_HREF = "/resources";
const LEGIT_HREF = "/resources";

const cardClass =
  "flex min-h-[132px] flex-col gap-1.5 rounded-2xl p-4 outline-none transition active:scale-[0.98] focus-visible:ring-[3px] focus-visible:ring-ring/50";

/** Dos herramientas con valor inmediato, sin depender de reseñas. */
export function ToolCards() {
  return (
    <section aria-label="Tools" className="grid grid-cols-2 gap-2.5">
      <TrackedLink
        href={PAY_HREF}
        event="home_tool_click"
        properties={{ tool: "pay" }}
        className={`${cardClass} bg-foreground text-background hover:bg-foreground/90`}
      >
        <Calculator strokeWidth={1.75} className="size-6 text-brand-on-dark" aria-hidden="true" />
        <span className="text-[17px] leading-tight font-extrabold">Check my pay</span>
        <span className="text-xs text-background/75">Hourly or piece rate. 10&nbsp;sec.</span>
        <ArrowRight
          strokeWidth={1.75}
          className="mt-auto size-5 self-end text-background/75"
          aria-hidden="true"
        />
      </TrackedLink>
      <TrackedLink
        href={LEGIT_HREF}
        event="home_tool_click"
        properties={{ tool: "legit" }}
        className={`${cardClass} border border-border bg-card hover:border-input`}
      >
        <ShieldAlert strokeWidth={1.75} className="size-6 text-bad" aria-hidden="true" />
        <span className="text-[17px] leading-tight font-extrabold">Is it legit?</span>
        <span className="text-xs text-muted-foreground">Red flags to check before you start.</span>
        <ArrowRight
          strokeWidth={1.75}
          className="mt-auto size-5 self-end text-muted-foreground"
          aria-hidden="true"
        />
      </TrackedLink>
    </section>
  );
}
