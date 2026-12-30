"use server";

import { revalidatePath } from "next/cache";

import { getUserId } from "@/lib/auth";
import {
  appendReason,
  isTrustedReporter,
  shouldHideForReports,
} from "@/lib/moderation";
import { createAdminClient } from "@/lib/supabase/admin";

import {
  listingReportSchema,
  reportSchema,
  type ReportFormState,
} from "./schema";

const SAVE_ERROR: ReportFormState = {
  status: "error",
  message: "We couldn't send your report. Try again in a minute.",
};

type Admin = ReturnType<typeof createAdminClient>;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Cuenta con historial al momento de reportar (≥ 7 días y ≥ 1 reseña
 * publicada): solo esos reportes suman para ocultar. El resto (incluidos
 * negocios) crea un caso para revisión; a los 5 días igual se resuelve solo.
 */
async function countsForHide(admin: Admin, userId: string): Promise<boolean> {
  const [{ data: profile }, { count }] = await Promise.all([
    admin.from("profiles").select("created_at").eq("id", userId).maybeSingle(),
    admin
      .from("reviews")
      .select("id", { count: "exact", head: true })
      .eq("author_id", userId)
      .eq("status", "published"),
  ]);
  if (!profile) return false;
  return isTrustedReporter({
    accountAgeDays: (Date.now() - new Date(profile.created_at).getTime()) / DAY_MS,
    publishedReviews: count ?? 0,
  });
}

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
    return { status: "error", message: "Log in to send a report." };
  }
  if (formData.has("listing_id")) return reportListing(userId, formData);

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
    counts_for_hide: await countsForHide(admin, userId),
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
    .eq("counts_for_hide", true)
    .not("reporter_id", "is", null);
  const reporters = new Set((open ?? []).map((r) => r.reporter_id)).size;

  if (shouldHideForReports(reporters, review.status)) {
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

/** Mismo flujo para avisos de /services: 2 reportantes con historial → `hidden`. */
async function reportListing(
  userId: string,
  formData: FormData,
): Promise<ReportFormState> {
  const parsed = listingReportSchema.safeParse({
    listing_id: formData.get("listing_id"),
    reason: formData.get("reason"),
    details: formData.get("details"),
  });
  if (!parsed.success) {
    return { status: "error", message: parsed.error.issues[0]!.message };
  }
  const report = parsed.data;

  const admin = createAdminClient();

  // Solo avisos que el público ve (o que ya se ocultaron por reportes).
  const { data: listing } = await admin
    .from("listings")
    .select("id, status, moderation_reason")
    .eq("id", report.listing_id)
    .in("status", ["published", "hidden"])
    .maybeSingle();
  if (!listing) {
    return { status: "error", message: "This listing can't be reported." };
  }

  const { error } = await admin.from("reports").insert({
    listing_id: listing.id,
    reporter_id: userId,
    counts_for_hide: await countsForHide(admin, userId),
    reason: report.reason,
    details: report.details ?? null,
  });
  if (error) {
    return error.code === "23505"
      ? { status: "error", message: "You've already reported this listing." }
      : SAVE_ERROR;
  }

  const { data: open } = await admin
    .from("reports")
    .select("reporter_id")
    .eq("listing_id", listing.id)
    .eq("status", "open")
    .eq("counts_for_hide", true)
    .not("reporter_id", "is", null);
  const reporters = new Set((open ?? []).map((r) => r.reporter_id)).size;

  if (shouldHideForReports(reporters, listing.status)) {
    await admin
      .from("listings")
      .update({
        status: "hidden",
        moderation_reason: appendReason(
          listing.moderation_reason,
          "reports:hidden",
        ),
      })
      .eq("id", listing.id)
      .eq("status", "published");
  }

  revalidatePath("/services");
  revalidatePath("/admin");
  return { status: "sent" };
}
