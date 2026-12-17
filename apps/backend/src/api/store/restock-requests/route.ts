import { MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { StoreRequestWithContext } from "@medusajs/medusa/api/store/types"
import createRestockRequestWorkflow from "../../../workflows/create-restock-request"
import { PostRestockRequestSchema } from "./validators"

export async function POST(req: StoreRequestWithContext<PostRestockRequestSchema>, res: MedusaResponse) {
  const channels = req.publishable_key_context?.sales_channel_ids ?? []
  if (channels.length !== 1) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The publishable key must authorize exactly one sales channel.")
  await createRestockRequestWorkflow(req.scope).run({ input: {
    ...req.validatedBody,
    sales_channel_id: channels[0],
    customer_id: req.auth_context?.actor_id,
    // The storefront sends the shopper's locale, so the back-in-stock email is in their language.
    locale: req.locale ?? null,
  } })
  return res.status(200).json({ success: true })
}
