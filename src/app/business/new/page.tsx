import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AddBusinessForm } from "@/components/business/add-business-form";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";

import { coordsSchema } from "./schema";

export const metadata: Metadata = {
  title: "Add a business · BackpackerReview",
  robots: { index: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function NewBusinessPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  return (
    <Suspense>
      <NewBusinessContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NewBusinessContent({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const coords = coordsSchema.safeParse({ lat: params.lat, lng: params.lng });
  const query = coords.success
    ? `?lat=${coords.data.lat}&lng=${coords.data.lng}`
    : "";
  await requireUser(`/business/new${query}`);

  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl leading-[30px] font-bold">Add a business</h1>
        <p className="text-base text-muted-foreground">
          We&apos;ll check it before it shows up on the map. Once it&apos;s
          added, anyone can review it.
        </p>
      </div>
      {coords.success ? (
        <AddBusinessForm lat={coords.data.lat} lng={coords.data.lng} />
      ) : (
        <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4">
          <p className="text-sm">
            First, drop a pin on the map where the business is.
          </p>
          <Button asChild className="w-full">
            <Link href="/map">Pick the location on the map</Link>
          </Button>
        </div>
      )}
    </section>
  );
}
