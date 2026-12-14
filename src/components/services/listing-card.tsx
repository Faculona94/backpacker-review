import { Flag, Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { dayMonth } from "@/lib/format";
import { listingCategoryLabel, type ServiceListing } from "@/lib/listings";
import { cn } from "@/lib/utils";

/** Card de un aviso. Nunca muestra al autor; el contacto solo con sesión. */
export function ListingCard({
  listing,
  selected = false,
  showReport = true,
  showContact = true,
  action,
}: {
  listing: ServiceListing;
  selected?: boolean;
  showReport?: boolean;
  showContact?: boolean;
  /** Acción extra (ej. "Show on map"). */
  action?: ReactNode;
}) {
  const place = [listing.locality, listing.region].filter(Boolean).join(" ");
  return (
    <article
      id={`listing-${listing.id}`}
      className={cn(
        "flex scroll-mt-4 flex-col gap-2 rounded-2xl border bg-card p-4",
        selected ? "border-primary ring-[3px] ring-primary/20" : "border-border",
      )}
    >
      <div className="flex flex-col gap-0.5">
        <p className="text-xs font-semibold text-brand-strong">
          {listingCategoryLabel(listing.category)}
        </p>
        <h3 className="text-base leading-6 font-bold">{listing.title}</h3>
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          <MapPin strokeWidth={1.75} className="size-3.5" aria-hidden="true" />
          {place} · Posted {dayMonth(listing.created_at)}
        </p>
      </div>
      <p className="text-sm whitespace-pre-line">{listing.description}</p>
      {showContact && <Contact contact={listing.contact} />}
      {(action || showReport) && (
        <div className="flex items-center justify-between gap-2 pt-1">
          {action ?? <span />}
          {showReport && (
            <Link
              href={`/report?listing=${listing.id}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground underline-offset-4 hover:underline"
            >
              <Flag strokeWidth={1.75} className="size-3.5" aria-hidden="true" />
              Report
            </Link>
          )}
        </div>
      )}
    </article>
  );
}

function Contact({ contact }: { contact: string | null }) {
  if (!contact) {
    return (
      <p className="text-sm text-muted-foreground">
        <Link
          href="/login?next=/services"
          className="font-semibold text-brand-strong underline-offset-4 hover:underline"
        >
          Log in
        </Link>{" "}
        to see the contact details.
      </p>
    );
  }
  const isEmail = contact.includes("@");
  const Icon = isEmail ? Mail : Phone;
  const href = isEmail
    ? `mailto:${contact}`
    : `tel:${contact.replace(/[^\d+]/g, "")}`;
  return (
    <a
      href={href}
      className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-brand-strong underline-offset-4 hover:underline"
    >
      <Icon strokeWidth={1.75} className="size-4" aria-hidden="true" />
      {contact}
    </a>
  );
}
