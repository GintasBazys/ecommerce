import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { OrderWorkflowEvents } from "@medusajs/framework/utils"
import { Templates } from "../lib/email"
import { sendFulfillmentNotificationWorkflow } from "../workflows/send-fulfillment-notification"

// Staff created a fulfillment in the admin. "Send notification" off sends no_notification: true.
export default async function orderFulfillmentCreatedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ order_id: string; fulfillment_id: string; no_notification?: boolean }>) {
  if (data.no_notification) {
    return
  }
  await sendFulfillmentNotificationWorkflow(container).run({
    input: { fulfillment_id: data.fulfillment_id, template: Templates.ORDER_FULFILLED },
  })
}

export const config: SubscriberConfig = {
  event: OrderWorkflowEvents.FULFILLMENT_CREATED,
}
