"use server";

import { revalidatePath } from "next/cache";

import { getUserId } from "@/lib/auth";
import type { ReviewStatus } from "@/lib/constants";
import { appendReason, shouldHideForReports } from "@/lib/moderation";
import { createAdminClient } from "@/lib/supabase/admin";

import { reportSchema, type ReportFormState } from "./schema";

const SAVE_ERROR: ReportFormState = {
  status: "error",
  message: "We couldn't send your report. Try again in a minute.",
};

/**
 * Guarda el reporte y aplica la regla de ocultar (moderation.ts). Los reportes
 * solo entran por acá: la DB no deja insertarlos directo.
 */
export async function submitReport(
  _prev: ReportFormState,
  formData: FormData,
): Promise<ReportFormState> {
  const userId = await getUserId();
  if (!userId) {
    return { status: "error", message: "Log in to report a review." };
  }

  const parsed = reportSchema.safeParse({
    review_id: formData.get("review_id"),
    reason: formData.get("reason"),
    details: formData.get("details"),
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]!.message };
  }
  const report = parsed.data;

  const admin = createAdminClient();

  // Solo reseñas que el público ve (o que ya se ocultaron por reportes).
  const { data: review } = await admin
    .from("reviews")
    .select("id, status, moderation_reason, businesses (slug)")
    .eq("id", report.review_id)
    .in("status", ["published", "hidden"])
    .maybeSingle();
  if (!review) {
    return { status: "error", message: "This review can't be reported." };
  }

  const { error } = await admin.from("reports").insert({
    review_id: review.id,
    reporter_id: userId,
    reason: report.reason,
    details: report.details ?? null,
  });
  if (error) {
    return error.code === "23505"
      ? { status: "error", message: "You've already reported this review." }
      : SAVE_ERROR;
  }

  const { data: open } = await admin
    .from("reports")
    .select("reporter_id")
    .eq("review_id", review.id)
    .eq("status", "open")
    .not("reporter_id", "is", null);
  const reporters = new Set((open ?? []).map((r) => r.reporter_id)).size;

  if (shouldHideForReports(reporters, review.status as ReviewStatus)) {
    await admin
      .from("reviews")
      .update({
        status: "hidden",
        moderation_reason: appendReason(
          review.moderation_reason,
          "reports:hidden",
        ),
      })
      .eq("id", review.id)
      .eq("status", "published");
  }

  if (review.businesses) revalidatePath(`/b/${review.businesses.slug}`);
  revalidatePath("/admin");
  return { status: "sent" };
}
