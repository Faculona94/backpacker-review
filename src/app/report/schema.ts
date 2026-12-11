import { z } from "zod";

import {
  LISTING_REPORT_REASON_VALUES,
  REPORT_DETAILS_MAX,
  REPORT_REASON_VALUES,
} from "@/lib/constants";

const details = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
  z
    .string()
    .trim()
    .max(REPORT_DETAILS_MAX, `Keep the details under ${REPORT_DETAILS_MAX} characters.`)
    .optional(),
);

export const reportSchema = z.object({
  review_id: z.uuid({ error: "This review can't be reported." }),
  reason: z.enum(REPORT_REASON_VALUES, { error: "Choose a reason." }),
  details,
});

export const listingReportSchema = z.object({
  listing_id: z.uuid({ error: "This listing can't be reported." }),
  reason: z.enum(LISTING_REPORT_REASON_VALUES, { error: "Choose a reason." }),
  details,
});

export type ReportFormState =
  | { status: "idle" }
  | { status: "sent" }
  | { status: "error"; message: string };
