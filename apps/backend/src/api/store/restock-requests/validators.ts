import { z } from "@medusajs/framework/zod"

export const PostRestockRequestSchema = z.object({
  // Normalized here so the open-request uniqueness check treats address variants as one.
  email: z.string().trim().toLowerCase().email().max(254),
  variant_id: z.string().trim().min(1).max(255),
}).strict()
export type PostRestockRequestSchema = z.infer<typeof PostRestockRequestSchema>
