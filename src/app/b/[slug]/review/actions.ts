"use server";

import { revalidatePath } from "next/cache";

import { getUserId } from "@/lib/auth";
import {
  BURST_NEW_ACCOUNT_DAYS,
  BURST_WINDOW_HOURS,
  HIDDEN_OPEN_STATUS_FILTER,
} from "@/lib/constants";
import {
  decideStatus,
  isAuthorDeleted,
  reasonMessages,
} from "@/lib/moderation";
import { reviewMode } from "@/lib/review-rules";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { verifyTurnstile } from "@/lib/turnstile";

import { findQuarterReview } from "./existing";
import { reviewFormFields, reviewSchema, type ReviewFormState } from "./schema";

const HOUR_MS = 60 * 60 * 1000;
const SAVE_ERROR: ReviewFormState = {
  status: "error",
  messages: ["We couldn't save your review. Try again in a minute."],
};
const BLOCKED: ReviewFormState = {
  status: "error",
  messages: [
    "Your review of this place this quarter was taken down. You can leave a new one next quarter.",
  ],
};

/**
 * Crea la reseña o, si el autor ya tiene una en este negocio en el trimestre
 * (publicada o en revisión), la edita. El status lo decide siempre
 * `decideStatus` acá; el cliente nunca lo envía.
 */
export async function saveReview(
  _prev: ReviewFormState,
  formData: FormData,
): Promise<ReviewFormState> {
  const userId = await getUserId();
  if (!userId) {
    return { status: "error", messages: ["Log in to publish your review."] };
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

  // 1 reseña por usuario / negocio / trimestre (también lo garantiza el índice único).
  const { review: existing, error: existingError } = await findQuarterReview(
    userId,
    business.id,
  );
  if (existingError) return SAVE_ERROR;
  const mode = reviewMode(existing);
  if (mode === "blocked") return BLOCKED;

  const admin = createAdminClient();

  // Señal de abuso: varias cuentas nuevas reseñando el mismo negocio en poco
  // tiempo. Una cuenta nueva sola publica normalmente.
  const newSinceMs = Date.now() - BURST_NEW_ACCOUNT_DAYS * 24 * HOUR_MS;
  const newSince = new Date(newSinceMs).toISOString();
  const { data: profile } = await admin
    .from("profiles")
    .select("created_at")
    .eq("id", userId)
    .maybeSingle();
  const isNewAccount =
    !profile || new Date(profile.created_at).getTime() > newSinceMs;

  let otherNewAccountsOnBusiness = 0;
  if (isNewAccount) {
    const { data: recent, error: recentError } = await admin
      .from("reviews")
      .select("author_id, moderation_reason")
      .eq("business_id", business.id)
      .neq("author_id", userId)
      .gte(
        "created_at",
        new Date(Date.now() - BURST_WINDOW_HOURS * HOUR_MS).toISOString(),
      );
    if (recentError) return SAVE_ERROR;
    const authors = [
      ...new Set(
        (recent ?? [])
          .filter((r) => !isAuthorDeleted(r.moderation_reason))
          .flatMap((r) => (r.author_id ? [r.author_id] : [])),
      ),
    ];
    if (authors.length > 0) {
      const { count, error: newError } = await admin
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .in("id", authors)
        .gt("created_at", newSince);
      if (newError) return SAVE_ERROR;
      otherNewAccountsOnBusiness = count ?? 0;
    }
  }

  const decision = decideStatus({
    comment: review.comment,
    isNewAccount,
    otherNewAccountsOnBusiness,
    payType: review.pay_type,
    hourlyRate: review.hourly_rate,
  });

  const row = {
    ...review,
    status: decision.status,
    moderation_reason: decision.reason,
  };
  const { error } =
    mode === "edit" && existing
      ? await admin
          .from("reviews")
          .update({ ...row, updated_at: new Date().toISOString() })
          .eq("id", existing.id)
          .eq("author_id", userId)
          .in("status", ["published", "held"])
      : await admin
          .from("reviews")
          .insert({ ...row, business_id: business.id, author_id: userId });
  if (error) {
    // Dos envíos a la vez: el índice único frenó el segundo.
    if (error.code === "23505") {
      return {
        status: "error",
        messages: [
          "You've already reviewed this place this quarter. Open the form again to edit it.",
        ],
      };
    }
    return SAVE_ERROR;
  }

  revalidatePath(`/b/${business.slug}`);
  revalidatePath("/my-reviews");

  if (decision.status !== "published") {
    return { status: "held", messages: reasonMessages(decision.reason) };
  }

  // "You're the first to report on X": esta es la única publicada del negocio.
  const { count: published } = await admin
    .from("reviews")
    .select("id", { count: "exact", head: true })
    .eq("business_id", business.id)
    .eq("status", "published");
  return { status: "published", first: published === 1 };
}
