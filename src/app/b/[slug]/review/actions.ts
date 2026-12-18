"use server";

import { revalidatePath } from "next/cache";

import { getUserId } from "@/lib/auth";
import { HIDDEN_OPEN_STATUS_FILTER } from "@/lib/constants";
import { decideStatus, reasonMessages } from "@/lib/moderation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { verifyTurnstile } from "@/lib/turnstile";

import { reviewFormFields, reviewSchema, type ReviewFormState } from "./schema";

const DAY_MS = 24 * 60 * 60 * 1000;
const SAVE_ERROR: ReviewFormState = {
  status: "error",
  messages: ["We couldn't save your review. Try again in a minute."],
};

/**
 * Crea la reseña o, si el autor ya tiene una `held` en este negocio, la edita.
 * El status lo decide siempre `decideStatus` acá; el cliente nunca lo envía.
 */
export async function saveReview(
  _prev: ReviewFormState,
  formData: FormData,
): Promise<ReviewFormState> {
  const userId = await getUserId();
  if (!userId) {
    return { status: "error", messages: ["Log in to leave a review."] };
  }

  const parsed = reviewSchema.safeParse(reviewFormFields(formData));
  if (!parsed.success) {
    return {
      status: "error",
      messages: [...new Set(parsed.error.issues.map((i) => i.message))],
    };
  }
  const review = parsed.data;

  const token = formData.get("cf-turnstile-response");
  if (!(await verifyTurnstile(typeof token === "string" ? token : ""))) {
    return {
      status: "error",
      messages: ["Complete the anti-spam check and try again."],
    };
  }

  // RLS: solo devuelve negocios publicados.
  const supabase = await createClient();
  const slug = formData.get("slug");
  const { data: business } = await supabase
    .from("businesses")
    .select("id, slug")
    .eq("slug", typeof slug === "string" ? slug : "")
    .not("open_status", "in", HIDDEN_OPEN_STATUS_FILTER)
    .maybeSingle();
  if (!business) {
    return {
      status: "error",
      messages: ["This business can't be reviewed yet."],
    };
  }

  const admin = createAdminClient();

  // 1 reseña por negocio por usuario; solo se puede editar mientras está `held`.
  const { data: existing, error: existingError } = await admin
    .from("reviews")
    .select("id, status")
    .eq("author_id", userId)
    .eq("business_id", business.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existingError) return SAVE_ERROR;
  if (existing && existing.status !== "held") {
    return {
      status: "error",
      messages: ["You've already reviewed this place. See it in My reviews."],
    };
  }

  // Señales de abuso.
  const { data: profile } = await admin
    .from("profiles")
    .select("created_at")
    .eq("id", userId)
    .maybeSingle();
  const accountAgeHours = profile
    ? (Date.now() - new Date(profile.created_at).getTime()) / (60 * 60 * 1000)
    : 0;

  let recent = admin
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .gte("created_at", new Date(Date.now() - DAY_MS).toISOString());
  if (existing) recent = recent.neq("id", existing.id);
  const { count, error: countError } = await recent;
  if (countError) return SAVE_ERROR;

  const decision = decideStatus({
    comment: review.comment,
    accountAgeHours,
    businessReviewsLast24h: count ?? 0,
    payType: review.pay_type,
    hourlyRate: review.hourly_rate,
  });

  const row = {
    ...review,
    status: decision.status,
    moderation_reason: decision.reason,
  };
  const { error } = existing
    ? await admin
        .from("reviews")
        .update(row)
        .eq("id", existing.id)
        .eq("author_id", userId)
        .eq("status", "held")
    : await admin
        .from("reviews")
        .insert({ ...row, business_id: business.id, author_id: userId });
  if (error) return SAVE_ERROR;

  revalidatePath(`/b/${business.slug}`);
  revalidatePath("/my-reviews");

  return decision.status === "published"
    ? { status: "published" }
    : { status: "held", messages: reasonMessages(decision.reason) };
}
