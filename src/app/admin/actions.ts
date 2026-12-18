"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth";
import { refreshOpenStatus } from "@/lib/curation";
import { appendReason } from "@/lib/moderation";
import { createAdminClient } from "@/lib/supabase/admin";

const id = z.uuid();
const reviewDecision = z.enum(["publish", "remove"]);
const businessDecision = z.enum(["publish", "reject"]);
const openDecision = z.enum(["open", "closed"]);

/**
 * publish: held → published, o restaurar una reportada/oculta (descarta sus reportes).
 * remove: → removed (resuelve sus reportes).
 */
export async function moderateReview(
  reviewId: string,
  decision: "publish" | "remove",
): Promise<void> {
  await requireAdmin();
  const rid = id.parse(reviewId);
  const d = reviewDecision.parse(decision);
  const admin = createAdminClient();

  const { data: review } = await admin
    .from("reviews")
    .select("moderation_reason, businesses (slug)")
    .eq("id", rid)
    .maybeSingle();
  if (!review) return;

  const status = d === "publish" ? "published" : "removed";
  const { error } = await admin
    .from("reviews")
    .update({
      status,
      moderation_reason: appendReason(review.moderation_reason, `admin:${d}`),
    })
    .eq("id", rid);
  if (error) throw new Error("Couldn't update the review.");

  await admin
    .from("reports")
    .update({
      status: d === "publish" ? "dismissed" : "resolved",
      resolved_at: new Date().toISOString(),
    })
    .eq("review_id", rid)
    .eq("status", "open");

  revalidatePath("/admin");
  if (review.businesses) revalidatePath(`/b/${review.businesses.slug}`);
}

/** Igual que moderateReview, para avisos de /services. */
export async function moderateListing(
  listingId: string,
  decision: "publish" | "remove",
): Promise<void> {
  await requireAdmin();
  const lid = id.parse(listingId);
  const d = reviewDecision.parse(decision);
  const admin = createAdminClient();

  const { data: listing } = await admin
    .from("listings")
    .select("moderation_reason")
    .eq("id", lid)
    .maybeSingle();
  if (!listing) return;

  const { error } = await admin
    .from("listings")
    .update({
      status: d === "publish" ? "published" : "removed",
      moderation_reason: appendReason(listing.moderation_reason, `admin:${d}`),
    })
    .eq("id", lid);
  if (error) throw new Error("Couldn't update the listing.");

  await admin
    .from("reports")
    .update({
      status: d === "publish" ? "dismissed" : "resolved",
      resolved_at: new Date().toISOString(),
    })
    .eq("listing_id", lid)
    .eq("status", "open");

  revalidatePath("/admin");
  revalidatePath("/services");
}

export async function moderateBusiness(
  businessId: string,
  decision: "publish" | "reject",
): Promise<void> {
  await requireAdmin();
  const bid = id.parse(businessId);
  const d = businessDecision.parse(decision);

  const { error } = await createAdminClient()
    .from("businesses")
    .update({ status: d === "publish" ? "published" : "rejected" })
    .eq("id", bid)
    .eq("status", "pending");
  if (error) throw new Error("Couldn't update the business.");

  revalidatePath("/admin");
}

/**
 * Cola "Closed (hidden)": admin confirma cerrado (final para la comunidad) o
 * abierto/reabre (reinicia el conteo de "No" y vuelve a mostrar ficha y
 * reseñas). Queda como check `admin`; nada se borra (soft delete, Fase 8.12).
 */
export async function curateBusiness(
  businessId: string,
  decision: "open" | "closed",
): Promise<void> {
  await requireAdmin();
  const bid = id.parse(businessId);
  const d = openDecision.parse(decision);
  const admin = createAdminClient();

  const { data: business } = await admin
    .from("businesses")
    .select("slug")
    .eq("id", bid)
    .maybeSingle();
  if (!business) return;

  const { error } = await admin
    .from("business_checks")
    .insert({ business_id: bid, source: "admin", result: d });
  if (error) throw new Error("Couldn't save the decision.");
  await refreshOpenStatus(admin, bid);

  revalidatePath("/admin");
  revalidatePath(`/b/${business.slug}`);
  revalidatePath("/sitemap.xml");
}
