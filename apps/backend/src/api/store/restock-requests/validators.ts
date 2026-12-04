import { z } from "@medusajs/framework/zod"

export const PostRestockRequestSchema = z.object({
  email: z.string().trim().email().max(254),
  variant_id: z.string().trim().min(1).max(255),
}).strict()
export type PostRestockRequestSchema = z.infer<typeof PostRestockRequestSchema>
