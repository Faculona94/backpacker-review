"use server";

import { getUserId } from "@/lib/auth";
import { makeSlug } from "@/lib/slug";
import { createClient } from "@/lib/supabase/server";

import { newBusinessSchema, type NewBusinessState } from "./schema";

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

  const supabase = await createClient();
  // status queda 'pending' (default de la DB); el cliente no puede fijarlo.
  // Sin .select(): RLS no deja leer negocios pending.
  const { error } = await supabase.from("businesses").insert({
    slug: makeSlug(b.name, b.locality, crypto.randomUUID()),
    name: b.name,
    address: b.address,
    locality: b.locality,
    region: b.region,
    category: b.category,
    location: `SRID=4326;POINT(${b.lng} ${b.lat})`,
    source: "user",
  });
  if (error) {
    return {
      status: "error",
      message: "We couldn't save the business. Try again in a minute.",
    };
  }
  return { status: "done" };
}
