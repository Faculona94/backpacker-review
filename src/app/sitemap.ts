import type { MetadataRoute } from "next";
import { cacheLife } from "next/cache";

import { SITE_URL } from "@/lib/site";
import { createPublicClient } from "@/lib/supabase/public";

const STATIC_PATHS = ["/", "/pay", "/legit", "/map", "/services", "/resources", "/report", "/terms", "/privacy", "/how-we-make-money"];

/**
 * Páginas estáticas + fichas con al menos 1 reseña publicada. Las fichas sin
 * reseñas llevan `noindex` (ver generateMetadata en /b/[slug]).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");

  const pages: MetadataRoute.Sitemap = STATIC_PATHS.map((path) => ({
    url: `${SITE_URL}${path === "/" ? "" : path}`,
  }));

  const supabase = createPublicClient();
  const { data: stats } = await supabase
    .from("business_review_stats")
    .select("business_id, last_review_at");
  const lastReview = new Map(
    (stats ?? []).flatMap((s) =>
      s.business_id ? [[s.business_id, s.last_review_at] as const] : [],
    ),
  );
  if (lastReview.size === 0) return pages;

  const { data: businesses } = await supabase
    .from("businesses")
    .select("id, slug")
    .in("id", [...lastReview.keys()]);

  return [
    ...pages,
    ...(businesses ?? []).map((b) => ({
      url: `${SITE_URL}/b/${b.slug}`,
      lastModified: lastReview.get(b.id) ?? undefined,
    })),
  ];
}
