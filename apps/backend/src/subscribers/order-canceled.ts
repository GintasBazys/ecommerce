import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { OrderWorkflowEvents } from "@medusajs/framework/utils"
import { sendOrderCanceledNotificationWorkflow } from "../workflows/send-order-canceled-notification"

// The order was cancelled (by staff in the admin). The event has no notification flag; the workflow
// skips orders created with no_notification.
export default async function orderCanceledHandler({ event: { data }, container }: SubscriberArgs<{ id: string }>) {
  await sendOrderCanceledNotificationWorkflow(container).run({ input: { id: data.id } })
}

export const config: SubscriberConfig = {
  event: OrderWorkflowEvents.CANCELED,
}
