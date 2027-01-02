import { z } from "@medusajs/framework/zod";
import { createFindParams } from "@medusajs/medusa/api/utils/validators";

// Medusa's list parameters for a public list, with the page size capped: its own accept any limit.
export function createStoreListParams({ limit, maxLimit }: { limit: number; maxLimit: number }) {
  return createFindParams().merge(
    z.object({
      limit: z.coerce
        .number()
        .int()
        .min(0)
        .default(limit)
        .transform((value) => Math.min(value, maxLimit)),
    })
  );
}
