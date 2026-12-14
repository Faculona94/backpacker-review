import { ChevronRight, ShieldCheck } from "lucide-react";
import Link from "next/link";

/** Acceso a la calculadora de paga (pasa a /rights en la Fase 8.7). */
export function PayCheckLink() {
  return (
    <Link
      href="/resources"
      className="flex items-center gap-3 rounded-2xl bg-secondary px-4 py-3.5 outline-none hover:bg-secondary/80 focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <ShieldCheck strokeWidth={1.75} className="size-[22px] shrink-0 text-good" aria-hidden="true" />
      <span className="flex flex-1 flex-col">
        <span className="text-[15px] font-bold">Am I being paid fairly?</span>
        <span className="text-xs font-medium text-muted-foreground">
          Check your pay against the Fair Work minimum
        </span>
      </span>
      <ChevronRight strokeWidth={1.75} className="size-5 text-muted-foreground" aria-hidden="true" />
    </Link>
  );
}
