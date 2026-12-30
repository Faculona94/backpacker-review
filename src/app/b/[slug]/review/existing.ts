import "server-only";

import { isAuthorDeleted } from "@/lib/moderation";
import { quarterStart } from "@/lib/review-rules";
import { createAdminClient } from "@/lib/supabase/admin";

const COLUMNS =
  "id, status, moderation_reason, job_type, role, employment_basis, employment_type, period_month, period_year, weekly_hours, pay_type, hourly_rate, piece_rate, piece_unit, payslip, got_payslip, cash_no_receipt, paid_on_time, super_paid, trial_length, unpaid_trial, counts_88_days, accommodation_provided, accommodation_cost_week, accommodation_deducted, rating_pay, rating_conditions, rating_treatment, rating_accommodation, tags, comment";

/**
 * La reseña del autor en este negocio en el trimestre actual, sin las que
 * borró él mismo (no cuentan para el límite, igual que el índice único).
 * Cliente admin: `moderation_reason` no se expone por la API pública.
 */
export async function findQuarterReview(userId: string, businessId: string) {
  const { data, error } = await createAdminClient()
    .from("reviews")
    .select(COLUMNS)
    .eq("author_id", userId)
    .eq("business_id", businessId)
    .eq("quarter", quarterStart(new Date()));
  if (error) return { review: null, error };
  const review =
    (data ?? []).find((r) => !isAuthorDeleted(r.moderation_reason)) ?? null;
  return { review, error: null };
}
