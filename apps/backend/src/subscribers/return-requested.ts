import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { Templates } from "../lib/email"
import { attempt } from "../lib/error-reporting"
import { assignReturnLocationWorkflow } from "../workflows/review-return"
import { sendReturnNotificationWorkflow } from "../workflows/send-return-notification"

export default async function returnRequestedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ order_id: string; return_id: string }>) {
  // Before anything else: without a location the return can't be received in the admin.
  await attempt(container, `Could not set the stock location of return ${data.return_id}`, () =>
    assignReturnLocationWorkflow(container).run({ input: { return_id: data.return_id } })
  )

  await sendReturnNotificationWorkflow(container).run({
    input: { return_id: data.return_id, template: Templates.RETURN_REQUESTED },
  })
}

export const config: SubscriberConfig = {
  event: "order.return_requested",
}
