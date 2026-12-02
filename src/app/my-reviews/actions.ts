"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { appendReason, AUTHOR_DELETED } from "@/lib/moderation";
import { createAdminClient } from "@/lib/supabase/admin";

const id = z.uuid();

/**
 * El autor borra su reseña: soft delete (`removed` + `author:deleted` en
 * `moderation_reason`) para conservar la auditoría. Sus reportes abiertos se
 * resuelven, así no queda en la cola del admin.
 */
export async function deleteReview(reviewId: string): Promise<void> {
  const userId = await requireUser("/my-reviews");
  const rid = id.parse(reviewId);
  const admin = createAdminClient();

  // Ownership: solo reseñas propias que no estén ya removidas.
  const { data: review } = await admin
    .from("reviews")
    .select("moderation_reason, businesses (slug)")
    .eq("id", rid)
    .eq("author_id", userId)
    .neq("status", "removed")
    .maybeSingle();
  if (!review) return;

  const { error } = await admin
    .from("reviews")
    .update({
      status: "removed",
      moderation_reason: appendReason(review.moderation_reason, AUTHOR_DELETED),
    })
    .eq("id", rid)
    .eq("author_id", userId);
  if (error) throw new Error("Couldn't delete the review.");

  await admin
    .from("reports")
    .update({ status: "resolved", resolved_at: new Date().toISOString() })
    .eq("review_id", rid)
    .eq("status", "open");

  revalidatePath("/my-reviews");
  if (review.businesses) revalidatePath(`/b/${review.businesses.slug}`);
}
