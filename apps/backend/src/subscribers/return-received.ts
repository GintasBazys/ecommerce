import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { Templates } from "../lib/email"
import { sendReturnNotificationWorkflow } from "../workflows/send-return-notification"

// Once staff receive a return in the admin, tells the customer it arrived. Staff then refund the
// outstanding amount from the order's payment in the admin, which sends its own email
// (payment-refunded.ts).
export default async function returnReceivedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ order_id: string; return_id: string }>) {
  await sendReturnNotificationWorkflow(container).run({
    input: { return_id: data.return_id, template: Templates.RETURN_RECEIVED },
  })
}

export const config: SubscriberConfig = {
  event: "order.return_received",
}
