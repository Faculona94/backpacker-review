import { REPORT_AUTO_REMOVE_DAYS } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Vercel Cron diario (vercel.json): reportes sin resolver a los
 * REPORT_AUTO_REMOVE_DAYS días → reseña `removed`. Vercel manda
 * `Authorization: Bearer $CRON_SECRET`; sin secret configurado, falla cerrado.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data, error } = await createAdminClient().rpc("expire_reports", {
    max_age: `${REPORT_AUTO_REMOVE_DAYS} days`,
  });
  if (error) {
    console.error("expire_reports failed", error);
    return Response.json({ error: "expire_reports failed" }, { status: 500 });
  }
  return Response.json({ removed: data });
}
