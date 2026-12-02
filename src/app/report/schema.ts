import { z } from "zod";

import { REPORT_DETAILS_MAX, REPORT_REASON_VALUES } from "@/lib/constants";

export const reportSchema = z.object({
  review_id: z.uuid({ error: "This review can't be reported." }),
  reason: z.enum(REPORT_REASON_VALUES, { error: "Choose a reason." }),
  details: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? undefined : v),
    z
      .string()
      .trim()
      .max(
        REPORT_DETAILS_MAX,
        `Keep the details under ${REPORT_DETAILS_MAX} characters.`,
      )
      .optional(),
  ),
});

export type ReportFormState =
  | { status: "idle" }
  | { status: "sent" }
  | { status: "error"; message: string };
