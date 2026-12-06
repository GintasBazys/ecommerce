import { z } from "@medusajs/framework/zod";

// Byline shown on the storefront; a blank value clears it.
export const BlogAuthorNameSchema = z
  .string()
  .trim()
  .max(120)
  .transform((value) => value || null)
  .nullable()
  .optional();

export const BlogPostImageSchema = z.object({
  file_id: z.string().min(1),
  url: z.string().min(1),
});

// Accepts an ISO string or Date; an empty value clears the publish date.
export const BlogPublishedAtSchema = z.preprocess(
  (val) => {
    if (!val) {
      return null;
    }

    if (typeof val === "string") {
      return new Date(val);
    }

    return val;
  },
  z.date().nullable().optional()
);
