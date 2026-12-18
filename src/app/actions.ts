"use server";

import { cookies } from "next/headers";
import { z } from "zod";

import { HOME_REGION_COOKIE, PILOT_REGION_VALUES } from "@/lib/constants";

const regionSchema = z.enum(PILOT_REGION_VALUES);
const ONE_YEAR_S = 60 * 60 * 24 * 365;

/** "Change" en "This month in …": recuerda la región elegida en una cookie. */
export async function setHomeRegion(formData: FormData) {
  const parsed = regionSchema.safeParse(formData.get("region"));
  if (!parsed.success) return;
  (await cookies()).set(HOME_REGION_COOKIE, parsed.data, {
    path: "/",
    maxAge: ONE_YEAR_S,
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  });
}
