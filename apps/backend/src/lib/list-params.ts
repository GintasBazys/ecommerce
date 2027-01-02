import { z } from "@medusajs/framework/zod";

// The paging parameters of a public list, with the page size capped. Medusa's createFindParams accepts any limit and
// offset, and an order, fields and with_deleted that these routes do not read.
export function createStoreListParams({ limit, maxLimit }: { limit: number; maxLimit: number }) {
  return z.object({
    offset: z.coerce.number().int().min(0).default(0),
    limit: z.coerce
      .number()
      .int()
      .min(0)
      .default(limit)
      .transform((value) => Math.min(value, maxLimit)),
  });
}
