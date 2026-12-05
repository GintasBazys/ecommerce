import { z } from "@medusajs/framework/zod";
import { HOME_BANNER_PLACEMENTS } from "../../../lib/home-content";
import { CONTENT_LOCALES } from "../../../lib/locale";
import { endsAfterStart, endsAfterStartIssue, scheduleDateField } from "../schedule-validators";

// Banner links may be storefront paths ("/special-offers") or absolute http(s) URLs.
const linkField = z
  .string()
  .trim()
  .min(1)
  .refine((value) => /^\/(?!\/)/.test(value) || /^https?:\/\//i.test(value), {
    message: "Use a path starting with / or an http(s) URL",
  });

const optionalText = z.string().trim().nullable().optional();

const HomeBannerFieldsSchema = z.object({
  placement: z.enum(HOME_BANNER_PLACEMENTS),
  locale: z.enum(CONTENT_LOCALES).nullable().optional(),
  title: z.string().trim().min(1),
  subtitle: optionalText,
  alt_text: z.string().trim().min(1),
  link_url: linkField,
  image_url: z.string().min(1),
  // Empty for images that are not in Medusa file storage, e.g. static storefront assets under /images.
  image_file_id: z.string(),
  mobile_image_url: z.string().nullable().optional(),
  mobile_image_file_id: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
  starts_at: scheduleDateField,
  ends_at: scheduleDateField,
  sort_order: z.number().optional(),
});

export const PostAdminCreateHomeBannerSchema = HomeBannerFieldsSchema.refine(endsAfterStart, endsAfterStartIssue);

export const PostAdminUpdateHomeBannerSchema = HomeBannerFieldsSchema.partial().refine(endsAfterStart, endsAfterStartIssue);

export const PostAdminUpsertHomeSeoBlockSchema = z.object({
  locale: z.enum(CONTENT_LOCALES),
  heading: z.string().trim().min(1),
  content_html: z.string().min(1),
  is_active: z.boolean().optional(),
});

export type PostAdminCreateHomeBannerBody = z.infer<typeof PostAdminCreateHomeBannerSchema>;
export type PostAdminUpdateHomeBannerBody = z.infer<typeof PostAdminUpdateHomeBannerSchema>;
export type PostAdminUpsertHomeSeoBlockBody = z.infer<typeof PostAdminUpsertHomeSeoBlockSchema>;
