import { z } from "zod";

import {
  AU_BOUNDS,
  AU_STATE_VALUES,
  LISTING_CATEGORY_VALUES,
  LISTING_CONTACT_MAX,
  LISTING_DESCRIPTION_MAX,
  LISTING_TITLE_MAX,
} from "@/lib/constants";

const CONTACT_MESSAGE = "Add an email address or a phone number to be contacted.";

/** Email, o teléfono con 8–15 dígitos (con +, espacios, guiones o paréntesis). */
export function isValidContact(value: string): boolean {
  if (z.email().safeParse(value).success) return true;
  if (!/^\+?[\d\s()-]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, "").length;
  return digits >= 8 && digits <= 15;
}

export const coordsSchema = z.object({
  lat: z.coerce.number().min(AU_BOUNDS.minLat).max(AU_BOUNDS.maxLat),
  lng: z.coerce.number().min(AU_BOUNDS.minLng).max(AU_BOUNDS.maxLng),
});

const fieldsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Add a short title (at least 3 characters).")
    .max(LISTING_TITLE_MAX, `Keep the title under ${LISTING_TITLE_MAX} characters.`),
  category: z.enum(LISTING_CATEGORY_VALUES, { error: "Choose a category." }),
  description: z
    .string()
    .trim()
    .min(1, "Describe what you offer.")
    .max(
      LISTING_DESCRIPTION_MAX,
      `Keep the description under ${LISTING_DESCRIPTION_MAX} characters.`,
    ),
  contact: z
    .string()
    .trim()
    .max(LISTING_CONTACT_MAX, CONTACT_MESSAGE)
    .refine(isValidContact, CONTACT_MESSAGE),
  locality: z
    .string()
    .trim()
    .max(100, "Keep the town under 100 characters.")
    .transform((v) => (v === "" ? null : v)),
  region: z.enum(AU_STATE_VALUES, { error: "Choose a state." }),
});

/** Alta: campos + ubicación del pin. */
export const newListingSchema = fieldsSchema.extend(coordsSchema.shape);
/** Edición: la ubicación no cambia. */
export const editListingSchema = fieldsSchema.extend({ id: z.uuid() });

export type ListingFormState =
  | { status: "idle" }
  | { status: "error"; messages: string[] }
  | { status: "published" }
  | { status: "held"; messages: string[] };

/** Lee el FormData del form de aviso con los nombres de columna. */
export function listingFormFields(formData: FormData) {
  const field = (name: string) => formData.get(name) ?? "";
  return {
    id: field("id"),
    lat: field("lat"),
    lng: field("lng"),
    title: field("title"),
    category: field("category"),
    description: field("description"),
    contact: field("contact"),
    locality: field("locality"),
    region: field("region"),
  };
}
