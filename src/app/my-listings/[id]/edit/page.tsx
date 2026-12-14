import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";

import { ListingForm } from "@/components/services/listing-form";
import { PageSpinner } from "@/components/ui/spinner";
import { requireUser } from "@/lib/auth";
import { listingReasonMessages } from "@/lib/moderation";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Edit listing · BackpackerReview",
  robots: { index: false },
};

type Params = Promise<{ id: string }>;

export default function EditListingPage({ params }: { params: Params }) {
  return (
    <section className="mx-auto flex w-full max-w-sm flex-col gap-6">
      <h1 className="text-2xl leading-[30px] font-bold">Edit listing</h1>
      <Suspense fallback={<PageSpinner />}>
        <EditListingContent params={params} />
      </Suspense>
    </section>
  );
}

async function EditListingContent({ params }: { params: Params }) {
  const { id } = await params;
  const userId = await requireUser(`/my-listings/${id}/edit`);
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) notFound();

  // Solo avisos propios que todavía se pueden editar.
  const { data: listing } = await createAdminClient()
    .from("listings")
    .select("id, title, category, description, contact, locality, region, status, moderation_reason")
    .eq("id", parsed.data)
    .eq("owner_id", userId)
    .in("status", ["published", "held"])
    .maybeSingle();
  if (!listing) notFound();

  return (
    <>
      <p className="text-sm text-muted-foreground">
        To move the pin, delete this listing and post a new one.
      </p>
      <ListingForm
        id={listing.id}
        initial={{
          title: listing.title,
          category: listing.category,
          description: listing.description,
          contact: listing.contact,
          locality: listing.locality ?? "",
          region: listing.region,
        }}
        heldMessages={
          listing.status === "held"
            ? listingReasonMessages(listing.moderation_reason)
            : null
        }
      />
    </>
  );
}
