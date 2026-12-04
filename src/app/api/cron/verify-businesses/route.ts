import { RECHECK_AFTER_DAYS, VERIFY_BATCH } from "@/lib/constants";
import { refreshOpenStatus } from "@/lib/curation";
import { classifyWebsite, websiteUrl } from "@/lib/open-status";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 120;

const TIMEOUT_MS = 6000;
const CONCURRENCY = 6;
const VIEWS_RETENTION_DAYS = 30;

/** HEAD y, si no da ok, un GET (hay servidores que no aceptan HEAD). Sin seguir redirects. */
async function checkWebsite(url: URL): Promise<"ok" | "down"> {
  let result: "ok" | "down" = "down";
  for (const method of ["HEAD", "GET"] as const) {
    try {
      const res = await fetch(url, {
        method,
        redirect: "manual",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { "user-agent": "Mozilla/5.0 (compatible; LinkCheck/1.0)" },
        cache: "no-store",
      });
      await res.body?.cancel();
      result = classifyWebsite({ status: res.status });
    } catch {
      result = classifyWebsite({ error: true });
    }
    if (result === "ok") break;
  }
  return result;
}

/**
 * Vercel Cron semanal (vercel.json), verificación lazy: toma los negocios más
 * vistos de la semana con website y sin chequeo en RECHECK_AFTER_DAYS días,
 * guarda el resultado en `business_checks` y recalcula `open_status`.
 * Un website caído es señal débil: nunca oculta un negocio solo.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: targets, error } = await admin.rpc("businesses_to_verify", {
    max_results: VERIFY_BATCH,
    days: 7,
    recheck: `${RECHECK_AFTER_DAYS} days`,
  });
  if (error) {
    console.error("businesses_to_verify failed", error);
    return Response.json({ error: "businesses_to_verify failed" }, { status: 500 });
  }

  let checked = 0;
  let down = 0;
  const queue = [...(targets ?? [])];
  const worker = async () => {
    for (let t = queue.shift(); t; t = queue.shift()) {
      const url = websiteUrl(t.website);
      if (!url) continue;
      const result = await checkWebsite(url);
      const { error: insertError } = await admin
        .from("business_checks")
        .insert({ business_id: t.id, source: "website", result });
      if (insertError) {
        console.error("business_checks insert failed", insertError);
        continue;
      }
      checked += 1;
      if (result === "down") down += 1;
      try {
        await refreshOpenStatus(admin, t.id);
      } catch (e) {
        console.error("refreshOpenStatus failed", e);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  const cutoff = new Date(Date.now() - VIEWS_RETENTION_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  await admin.from("business_views").delete().lt("day", cutoff);

  return Response.json({ candidates: targets?.length ?? 0, checked, down });
}
