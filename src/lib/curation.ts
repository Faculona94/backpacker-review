import "server-only";

import type { CheckResult, CheckSource } from "@/lib/constants";
import { decideOpenStatus, type OpenStatusDecision } from "@/lib/open-status";
import { createAdminClient } from "@/lib/supabase/admin";

type AdminClient = ReturnType<typeof createAdminClient>;

/**
 * Recalcula `open_status` y `last_verified_at` de un negocio a partir de todas
 * sus filas de `business_checks` (src/lib/open-status.ts) y lo guarda.
 */
export async function refreshOpenStatus(
  admin: AdminClient,
  businessId: string,
): Promise<OpenStatusDecision> {
  const { data, error } = await admin
    .from("business_checks")
    .select("source, result, user_id, checked_at")
    .eq("business_id", businessId);
  if (error) throw error;

  const decision = decideOpenStatus(
    (data ?? []).map((c) => ({
      source: c.source as CheckSource,
      result: c.result as CheckResult,
      userId: c.user_id,
      checkedAt: c.checked_at,
    })),
  );
  const { error: updateError } = await admin
    .from("businesses")
    .update({
      open_status: decision.openStatus,
      last_verified_at: decision.lastVerifiedAt,
    })
    .eq("id", businessId);
  if (updateError) throw updateError;
  return decision;
}
