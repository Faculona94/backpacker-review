import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ListingForm } from "@/components/services/listing-form";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";

import { coordsSchema } from "../schema";

export const metadata: Metadata = {
  title: "Post a listing · BackpackerReview",
  robots: { index: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function NewListingPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense>
      <NewListingContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NewListingContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const coords = coordsSchema.safeParse({ lat: params.lat, lng: params.lng });
  const query = coords.success
    ? `?lat=${coords.data.lat}&lng=${coords.data.lng}`
    : "";
  await requireUser(`/services/new${query}`);

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl leading-[30px] font-bold">Post a listing</h1>
        <p className="text-base text-muted-foreground">
          Offer something to other backpackers: a van for sale, a room, lessons,
          odd jobs. It&apos;s free.
        </p>
      </div>
      {coords.success ? (
        <ListingForm coords={coords.data} />
      ) : (
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm">
            First, put a pin on your town or suburb on the map.
          </p>
          <Button asChild className="w-full">
            <Link href="/services">Pick the area on the map</Link>
          </Button>
        </div>
      )}
    </section>
  );
}
