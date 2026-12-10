import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { FulfillmentWorkflowEvents } from "@medusajs/framework/utils"
import { Templates } from "../lib/email"
import { sendFulfillmentNotificationWorkflow } from "../workflows/send-fulfillment-notification"

// Staff marked a fulfillment as delivered in the admin. `id` is the fulfillment's. Medusa's documented
// payload has only `id`, but markOrderFulfillmentAsDeliveredWorkflow also sends the admin's
// no_notification, so it is honoured here like for shipments.
export default async function deliveryCreatedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ id: string; no_notification?: boolean }>) {
  if (data.no_notification) {
    return
  }
  await sendFulfillmentNotificationWorkflow(container).run({
    input: { fulfillment_id: data.id, template: Templates.ORDER_DELIVERED },
  })
}

export const config: SubscriberConfig = {
  event: FulfillmentWorkflowEvents.DELIVERY_CREATED,
}
