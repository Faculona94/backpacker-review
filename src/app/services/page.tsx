import { ShieldAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ServicesExplorer } from "@/components/services/services-explorer";
import { Spinner } from "@/components/ui/spinner";
import { getUserId } from "@/lib/auth";
import type { ServiceListing } from "@/lib/listings";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Backpacker services · BackpackerReview",
  description:
    "Free listings from backpackers across Australia: vans for sale, rooms, lessons and odd jobs.",
};

const MAX_LISTINGS = 500;
const PUBLIC_COLUMNS =
  "id, title, description, category, locality, region, lat, lng, created_at, expires_at";

export default function ServicesPage() {
  return (
    <>
      <h1 className="sr-only">Backpacker services</h1>
      <Suspense
        fallback={
          <div className="flex justify-center py-12 text-muted-foreground">
            <Spinner label="Loading listings" className="size-6" />
          </div>
        }
      >
        <ServicesContent />
      </Suspense>
      <p className="mt-6 flex items-start gap-2 rounded-2xl border border-border bg-card p-4 text-sm text-muted-foreground">
        <ShieldAlert
          strokeWidth={1.75}
          className="mt-0.5 size-4 shrink-0"
          aria-hidden="true"
        />
        <span>
          Listings are posted by backpackers. We don&apos;t verify or guarantee
          services: meet in public and never pay in advance. See the{" "}
          <Link href="/terms" className="font-semibold text-brand-strong">
            Terms
          </Link>
          .
        </span>
      </p>
    </>
  );
}

async function ServicesContent() {
  // RLS: solo publicados y vigentes. `contact` solo con sesión (grant por columna).
  const loggedIn = (await getUserId()) !== null;
  const listings = await loadListings(loggedIn);
  if (!listings) {
    return (
      <p role="alert" className="rounded-2xl bg-bad-soft p-4 text-sm font-semibold text-bad">
        We couldn&apos;t load the listings. Try again in a minute.
      </p>
    );
  }
  return <ServicesExplorer listings={listings} />;
}

async function loadListings(loggedIn: boolean): Promise<ServiceListing[] | null> {
  const supabase = await createClient();
  if (loggedIn) {
    const { data } = await supabase
      .from("listings")
      .select(`${PUBLIC_COLUMNS}, contact`)
      .order("created_at", { ascending: false })
      .limit(MAX_LISTINGS);
    return data;
  }
  const { data } = await supabase
    .from("listings")
    .select(PUBLIC_COLUMNS)
    .order("created_at", { ascending: false })
    .limit(MAX_LISTINGS);
  return data?.map((l) => ({ ...l, contact: null })) ?? null;
}
