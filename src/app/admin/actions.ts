"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth";
import { appendReason } from "@/lib/moderation";
import { createAdminClient } from "@/lib/supabase/admin";

const id = z.uuid();
const reviewDecision = z.enum(["publish", "remove"]);
const businessDecision = z.enum(["publish", "reject"]);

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
