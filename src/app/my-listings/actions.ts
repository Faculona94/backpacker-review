"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { LISTING_DURATION_DAYS } from "@/lib/constants";
import { canRenew } from "@/lib/listings";
import { appendReason, AUTHOR_DELETED } from "@/lib/moderation";
import { createAdminClient } from "@/lib/supabase/admin";

const id = z.uuid();
const DAY_MS = 24 * 60 * 60 * 1000;

/** Extiende el aviso 30 días desde hoy (solo cerca del vencimiento o vencido). */
export async function renewListing(listingId: string): Promise<void> {
  const userId = await requireUser("/my-listings");
  const lid = id.parse(listingId);
  const admin = createAdminClient();

  const { data: listing } = await admin
    .from("listings")
    .select("status, expires_at")
    .eq("id", lid)
    .eq("owner_id", userId)
    .maybeSingle();
  if (!listing || !canRenew(listing)) return;

  const { error } = await admin
    .from("listings")
    .update({
      expires_at: new Date(Date.now() + LISTING_DURATION_DAYS * DAY_MS).toISOString(),
    })
    .eq("id", lid)
    .eq("owner_id", userId)
    .in("status", ["published", "held"]);
  if (error) throw new Error("Couldn't renew the listing.");

  revalidatePath("/my-listings");
  revalidatePath("/services");
}

/**
 * El dueño borra su aviso: soft delete (`removed` + `author:deleted`) para
 * conservar la auditoría; sus reportes abiertos se resuelven.
 */
export async function deleteListing(listingId: string): Promise<void> {
  const userId = await requireUser("/my-listings");
  const lid = id.parse(listingId);
  const admin = createAdminClient();

  const { data: listing } = await admin
    .from("listings")
    .select("moderation_reason")
    .eq("id", lid)
    .eq("owner_id", userId)
    .neq("status", "removed")
    .maybeSingle();
  if (!listing) return;

  const { error } = await admin
    .from("listings")
    .update({
      status: "removed",
      moderation_reason: appendReason(listing.moderation_reason, AUTHOR_DELETED),
    })
    .eq("id", lid)
    .eq("owner_id", userId);
  if (error) throw new Error("Couldn't delete the listing.");

  await admin
    .from("reports")
    .update({ status: "resolved", resolved_at: new Date().toISOString() })
    .eq("listing_id", lid)
    .eq("status", "open");

  revalidatePath("/my-listings");
  revalidatePath("/services");
}
