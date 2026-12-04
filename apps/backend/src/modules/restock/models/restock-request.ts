import { model } from "@medusajs/framework/utils"

const RestockRequest = model.define("restock_request", {
  id: model.id({ prefix: "restock" }).primaryKey(),
  email: model.text(),
  variant_id: model.text(),
  sales_channel_id: model.text(),
  customer_id: model.text().nullable(),
  // pending -> processing (leased by a worker) -> completed, or review when a
  // possibly accepted send can no longer be retried safely.
  status: model.enum(["pending", "processing", "review", "completed"]).default("pending"),
  attempts: model.number().default(0),
  next_attempt_at: model.dateTime().nullable(),
  lease_until: model.dateTime().nullable(),
  claim_token: model.text().nullable(),
  first_send_at: model.dateTime().nullable(),
  payload: model.json().nullable(),
  provider_id: model.text().nullable(),
}).indexes([
  {
    // Target of the ON CONFLICT clause in RestockModuleService.createPendingRequest.
    name: "IDX_restock_pending_unique",
    on: ["email", "variant_id", "sales_channel_id"],
    unique: true,
    where: "deleted_at IS NULL AND status IN ('pending', 'processing', 'review')",
  },
  {
    name: "IDX_restock_poll",
    on: ["next_attempt_at", "created_at"],
    where: "deleted_at IS NULL AND status IN ('pending', 'processing')",
  },
])

export default RestockRequest
