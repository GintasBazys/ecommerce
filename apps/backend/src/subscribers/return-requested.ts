import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { RETURN_REQUESTED_TEMPLATE } from "../lib/return-email"
import { assignReturnLocationWorkflow } from "../workflows/review-return"
import { sendReturnNotificationWorkflow } from "../workflows/send-return-notification"

export default async function returnRequestedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ order_id: string; return_id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  // Before anything else: without a location the return can't be received in the admin.
  try {
    await assignReturnLocationWorkflow(container).run({ input: { return_id: data.return_id } })
  } catch (error) {
    logger.error(`Could not set the stock location of return ${data.return_id}: ${(error as Error).message}`)
  }

  await sendReturnNotificationWorkflow(container).run({
    input: { return_id: data.return_id, template: RETURN_REQUESTED_TEMPLATE },
  })
}

export const config: SubscriberConfig = {
  event: "order.return_requested",
}
