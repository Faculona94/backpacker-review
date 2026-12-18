"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireUser } from "@/lib/auth";
import { HIDDEN_OPEN_STATUS_FILTER } from "@/lib/constants";
import { refreshOpenStatus } from "@/lib/curation";
import { createAdminClient } from "@/lib/supabase/admin";

const answerSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  answer: z.enum(["yes", "no"]),
});

/**
 * "Is this place still open?": 1 voto por usuario y negocio (cambiarlo lo
 * reemplaza). Escribe el server con la secret key y recalcula `open_status`.
 */
export async function answerOpen(slug: string, formData: FormData) {
  const userId = await requireUser(`/b/${slug}`);
  const parsed = answerSchema.safeParse({ slug, answer: formData.get("answer") });
  if (!parsed.success) return;

  const admin = createAdminClient();
  const { data: business } = await admin
    .from("businesses")
    .select("id, open_status")
    .eq("slug", parsed.data.slug)
    .eq("status", "published")
    .not("open_status", "in", HIDDEN_OPEN_STATUS_FILTER)
    .maybeSingle();
  // Oculto (likely_closed/closed): solo admin o FSQ lo reabren.
  if (!business) return;

  const { error } = await admin.from("business_checks").upsert(
    {
      business_id: business.id,
      source: "community",
      result: parsed.data.answer === "yes" ? "open" : "closed",
      user_id: userId,
      checked_at: new Date().toISOString(),
    },
    { onConflict: "business_id,user_id" },
  );
  if (error) throw error;

  const decision = await refreshOpenStatus(admin, business.id);
  revalidatePath(`/b/${parsed.data.slug}`);
  if (decision.openStatus !== business.open_status) revalidatePath("/admin");
}
