"use server";

import { revalidatePath } from "next/cache";

import { getUserId } from "@/lib/auth";
import { LISTINGS_ACTIVE_MAX } from "@/lib/constants";
import { decideListingStatus, listingReasonMessages } from "@/lib/moderation";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyTurnstile } from "@/lib/turnstile";

import {
  editListingSchema,
  listingFormFields,
  newListingSchema,
  type ListingFormState,
} from "./schema";

const HOUR_MS = 60 * 60 * 1000;
const SAVE_ERROR: ListingFormState = {
  status: "error",
  messages: ["We couldn't save your listing. Try again in a minute."],
};

const errorsOf = (issues: { message: string }[]): ListingFormState => ({
  status: "error",
  messages: [...new Set(issues.map((i) => i.message))],
});

/**
 * Crea un aviso o, con `id`, edita uno propio (`published` o `held`) y lo
 * re-evalúa. El status lo decide siempre `decideListingStatus` acá.
 */
export async function saveListing(
  _prev: ListingFormState,
  formData: FormData,
): Promise<ListingFormState> {
  const userId = await getUserId();
  if (!userId) {
    return { status: "error", messages: ["Log in to post a listing."] };
  }

  const fields = listingFormFields(formData);
  const editing = fields.id !== "";
  const parsed = editing
    ? editListingSchema.safeParse(fields)
    : newListingSchema.safeParse(fields);
  if (!parsed.success) return errorsOf(parsed.error.issues);

  const token = formData.get("cf-turnstile-response");
  if (!(await verifyTurnstile(typeof token === "string" ? token : ""))) {
    return {
      status: "error",
      messages: ["Complete the anti-spam check and try again."],
    };
  }

  const admin = createAdminClient();
  const now = new Date().toISOString();

  if (!editing) {
    // Tope de avisos vigentes por usuario.
    const { count, error } = await admin
      .from("listings")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", userId)
      .neq("status", "removed")
      .gt("expires_at", now);
    if (error) return SAVE_ERROR;
    if ((count ?? 0) >= LISTINGS_ACTIVE_MAX) {
      return {
        status: "error",
        messages: [
          `You can have up to ${LISTINGS_ACTIVE_MAX} active listings. Delete one in My listings first.`,
        ],
      };
    }
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("created_at")
    .eq("id", userId)
    .maybeSingle();
  const accountAgeHours = profile
    ? (Date.now() - new Date(profile.created_at).getTime()) / HOUR_MS
    : 0;

  const { title, category, description, contact, locality, region } =
    parsed.data;
  const decision = decideListingStatus({ title, description, accountAgeHours });
  const row = {
    title,
    category,
    description,
    contact,
    locality,
    region,
    status: decision.status,
    moderation_reason: decision.reason,
  };

  if ("id" in parsed.data) {
    const { data, error } = await admin
      .from("listings")
      .update(row)
      .eq("id", parsed.data.id)
      .eq("owner_id", userId)
      .in("status", ["published", "held"])
      .select("id");
    if (error) return SAVE_ERROR;
    if (!data.length) {
      return {
        status: "error",
        messages: ["This listing can't be edited anymore."],
      };
    }
  } else {
    const { error } = await admin.from("listings").insert({
      ...row,
      owner_id: userId,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
    });
    if (error) return SAVE_ERROR;
  }

  revalidatePath("/services");
  revalidatePath("/my-listings");

  return decision.status === "published"
    ? { status: "published" }
    : { status: "held", messages: listingReasonMessages(decision.reason) };
}
