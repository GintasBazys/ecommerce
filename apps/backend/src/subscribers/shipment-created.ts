import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { FulfillmentWorkflowEvents } from "@medusajs/framework/utils"
import { Templates } from "../lib/email"
import { sendFulfillmentNotificationWorkflow } from "../workflows/send-fulfillment-notification"

// Staff marked a fulfillment as shipped in the admin. `id` is the fulfillment's.
export default async function shipmentCreatedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string; no_notification?: boolean }>) {
  if (data.no_notification) {
    return
  }
  await sendFulfillmentNotificationWorkflow(container).run({
    input: { fulfillment_id: data.id, template: Templates.ORDER_SHIPPED },
  })
}

export const config: SubscriberConfig = {
  event: FulfillmentWorkflowEvents.SHIPMENT_CREATED,
}
