import { model } from "@medusajs/framework/utils"

const RestockRequest = model.define("restock_request", {
  id: model.id().primaryKey(),
  email: model.text(),
  variant_id: model.text(),
  sales_channel_id: model.text(),
  customer_id: model.text().nullable(),
  status: model.text().default("pending"),
  attempts: model.number().default(0),
  next_attempt_at: model.dateTime().nullable(),
  lease_until: model.dateTime().nullable(),
  claim_token: model.text().nullable(),
  first_send_at: model.dateTime().nullable(),
  payload: model.json().nullable(),
  provider_id: model.text().nullable(),
})

export default RestockRequest
