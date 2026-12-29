import { z } from "@medusajs/framework/zod";

import { isShopLink } from "../../lib/shop-link";

export const linkField = z.string().trim().min(1).refine(isShopLink, { message: "Use a path starting with / or an http(s) URL" });
