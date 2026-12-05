import { z } from "@medusajs/framework/zod";
import { CONTENT_LOCALES } from "../../../lib/locale";

// Shared blog post and category fields. A null locale shows the record in every locale.
export const BlogLocaleSchema = z.enum(CONTENT_LOCALES);
export const NullableBlogLocaleSchema = BlogLocaleSchema.nullable().optional();

// Byline shown on the storefront; a blank value clears it.
export const BlogAuthorNameSchema = z
  .string()
  .trim()
  .max(120)
  .transform((value) => value || null)
  .nullable()
  .optional();
