"use server";

import { revalidatePath } from "next/cache";

import { getUserId } from "@/lib/auth";
import {
  USER_BUSINESS_DUPLICATE_RADIUS_M,
  USER_BUSINESS_DUPLICATE_SIMILARITY,
} from "@/lib/constants";
import { decideUserBusinessStatus } from "@/lib/moderation";
import { makeSlug } from "@/lib/slug";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

import { newBusinessSchema, type NewBusinessState } from "./schema";

const FAILED: NewBusinessState = {
  status: "error",
  message: "We couldn't save the business. Try again in a minute.",
};

/**
 * Alta de negocio por un usuario (SPEC: se publica solo si pasa los chequeos).
 * Dirección en Australia: coords dentro de AU_BOUNDS + estado (Zod). Sin
 * duplicado cercano y texto limpio → `published` (lo escribe el server con la
 * secret key); si no → `pending` para /admin, con el insert del usuario (RLS
 * solo le deja crear `pending`).
 */
export async function createBusiness(
  _prev: NewBusinessState,
  formData: FormData,
): Promise<NewBusinessState> {
  if (!(await getUserId())) {
    return { status: "error", message: "Log in to add a business." };
  }

  const parsed = newBusinessSchema.safeParse({
    lat: formData.get("lat"),
    lng: formData.get("lng"),
    name: formData.get("name") ?? "",
    address: formData.get("address") ?? "",
    locality: formData.get("locality") ?? "",
    region: formData.get("region"),
    category: formData.get("category"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Check the form and try again.",
    };
  }
  const b = parsed.data;

  const admin = createAdminClient();
  const { data: duplicateNearby, error: dupError } = await admin.rpc(
    "business_duplicate_nearby",
    {
      p_name: b.name,
      p_lng: b.lng,
      p_lat: b.lat,
      radius_m: USER_BUSINESS_DUPLICATE_RADIUS_M,
      min_similarity: USER_BUSINESS_DUPLICATE_SIMILARITY,
    },
  );
  if (dupError) return FAILED;

  const decision = decideUserBusinessStatus({
    name: b.name,
    address: b.address,
    locality: b.locality,
    duplicateNearby: duplicateNearby === true,
  });

  const row = {
    slug: makeSlug(b.name, b.locality, crypto.randomUUID()),
    name: b.name,
    address: b.address,
    locality: b.locality,
    region: b.region,
    category: b.category,
    location: `SRID=4326;POINT(${b.lng} ${b.lat})`,
    source: "user",
  };

  if (decision.status === "published") {
    const { error } = await admin
      .from("businesses")
      .insert({ ...row, status: "published" });
    if (error) return FAILED;
    revalidatePath("/sitemap.xml");
    return { status: "done", published: true, slug: row.slug };
  }

  // status queda 'pending' (default de la DB); el cliente no puede fijarlo.
  // Sin .select(): RLS no deja leer negocios pending.
  const supabase = await createClient();
  const { error } = await supabase.from("businesses").insert(row);
  if (error) return FAILED;
  return { status: "done", published: false };
}
