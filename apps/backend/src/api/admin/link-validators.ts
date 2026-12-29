import { z } from "@medusajs/framework/zod";

// Links staff put on the storefront: a path ("/special-offers") or an absolute http(s) URL. Browsers read "//" and
// "/\" as the start of another site's address.
export const linkField = z
  .string()
  .trim()
  .min(1)
  .refine((value) => /^\/(?![/\\])/.test(value) || /^https?:\/\//i.test(value), {
    message: "Use a path starting with / or an http(s) URL",
  });
