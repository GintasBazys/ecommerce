import { z } from "@medusajs/framework/zod"
import { detectFileType } from "../../../lib/file-type"

const MAX_LABEL_BYTES = 5 * 1024 * 1024

// For the route's body parser: the label as base64, which takes a third more space, and the JSON around it.
export const RETURN_LABEL_BODY_LIMIT = "7mb"

export const PostAdminReturnLabelSchema = z.object({
  // The file, as base64. It isn't uploaded through Medusa's own upload route, which makes files public.
  content: z
    .string()
    .refine((content) => detectFileType(Buffer.from(content, "base64")), "The label must be a PDF, PNG or JPEG file")
    .refine((content) => Buffer.byteLength(content, "base64") <= MAX_LABEL_BYTES, "The label must be smaller than 5 MB"),
})

export const PostAdminDeclineReturnSchema = z.object({
  reason: z.string().trim().min(1, "Tell the customer why").max(500),
})
