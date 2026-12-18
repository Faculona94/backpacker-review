import { z } from "zod";

import {
  AU_BOUNDS,
  AU_STATE_VALUES,
  USER_BUSINESS_CATEGORIES,
} from "@/lib/constants";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

export const coordsSchema = z.object({
  lat: z.coerce.number().min(AU_BOUNDS.minLat).max(AU_BOUNDS.maxLat),
  lng: z.coerce.number().min(AU_BOUNDS.minLng).max(AU_BOUNDS.maxLng),
});

export const newBusinessSchema = coordsSchema.extend({
  name: z.string().trim().min(2, "Enter the business name.").max(200),
  address: optionalText(200),
  locality: optionalText(100),
  region: z.enum(AU_STATE_VALUES, { error: "Choose a state." }),
  category: z.enum(USER_BUSINESS_CATEGORIES, {
    error: "Choose a category.",
  }),
});

export type NewBusinessState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "done"; published: true; slug: string }
  | { status: "done"; published: false };
