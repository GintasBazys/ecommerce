import { z } from "@medusajs/framework/zod";

// Optional schedule date: "" or missing leaves the value unchanged, null clears it, strings are parsed as dates.
export const scheduleDateField = z.preprocess(
  (val) => {
    if (val === "" || val === undefined) {
      return undefined;
    }

    if (val === null) {
      return null;
    }

    if (typeof val === "string") {
      return new Date(val);
    }

    return val;
  },
  z.date().nullable().optional()
);

// An end before the start would silently hide the item forever. Checked only when both dates are sent.
export const endsAfterStart = (schedule: { starts_at?: Date | null; ends_at?: Date | null }) =>
  !schedule.starts_at || !schedule.ends_at || schedule.ends_at > schedule.starts_at;

export const endsAfterStartIssue = { message: "The end date must be after the start date", path: ["ends_at"] };
