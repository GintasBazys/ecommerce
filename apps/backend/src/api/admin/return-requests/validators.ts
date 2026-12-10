import { z } from "@medusajs/framework/zod"
import { isHttpUrl } from "../../../lib/http-url"

export const PostAdminReturnLabelSchema = z.object({
  label_url: z.string().refine(isHttpUrl, "Upload the label as a file first"),
})

export const PostAdminDeclineReturnSchema = z.object({
  reason: z.string().trim().min(1, "Tell the customer why").max(500),
})
