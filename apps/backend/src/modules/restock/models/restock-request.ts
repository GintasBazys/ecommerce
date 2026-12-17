import { model } from "@medusajs/framework/utils"

/**
 * Predicate of the partial unique index over open requests. Shared with the
 * ON CONFLICT clause in RestockModuleService.createPendingRequest, which must
 * repeat it for Postgres to infer the index as the conflict target.
 */
export const OPEN_REQUEST_PREDICATE = "deleted_at IS NULL AND status IN ('pending', 'processing', 'review')"

const RestockRequest = model.define("restock_request", {
  id: model.id({ prefix: "restock" }).primaryKey(),
  email: model.text(),
  variant_id: model.text(),
  sales_channel_id: model.text(),
  customer_id: model.text().nullable(),
  // The Medusa locale ("lt-LT") the alert was requested in; the email is written in it. Null for
  // requests made before it was recorded, which get English.
  locale: model.text().nullable(),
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
    name: "IDX_restock_pending_unique",
    on: ["email", "variant_id", "sales_channel_id"],
    unique: true,
    where: OPEN_REQUEST_PREDICATE,
  },
  {
    name: "IDX_restock_poll",
    on: ["next_attempt_at", "created_at"],
    where: "deleted_at IS NULL AND status IN ('pending', 'processing')",
  },
])

export default RestockRequest
