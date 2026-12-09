import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { refundPaymentWorkflow } from "@medusajs/medusa/core-flows"
import { RETURN_RECEIVED_TEMPLATE } from "../lib/return-email"
import { getReturnRefunds } from "../lib/return-status"
import { sendReturnNotificationWorkflow } from "../workflows/send-return-notification"

// Once staff receive a return in the admin, refund what the shop now owes (nothing when they refunded
// earlier), then email the customer. The refund sends its own email (payment-refunded.ts). A failed
// refund is logged and left for staff to do by hand from the order; the email still goes out.
export default async function returnReceivedHandler({
  event: { data },
  container,
}: SubscriberArgs<{ order_id: string; return_id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  try {
    const { data: orders } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "summary.*",
        "payment_collections.payments.id",
        "payment_collections.payments.captures.amount",
        "payment_collections.payments.refunds.amount",
      ],
      filters: { id: data.order_id },
    })

    for (const refund of orders[0] ? getReturnRefunds(orders[0]) : []) {
      await refundPaymentWorkflow(container).run({
        input: {
          payment_id: refund.payment_id,
          amount: refund.amount,
          note: `Return ${data.return_id}`,
          // Event retries must not refund twice.
          idempotency_key: `return-refund:${data.return_id}:${refund.payment_id}`,
        },
      })
    }
  } catch (error) {
    logger.error(`Automatic refund for return ${data.return_id} failed; refund it from the order in the admin.`, error as Error)
  }

  await sendReturnNotificationWorkflow(container).run({
    input: { return_id: data.return_id, template: RETURN_RECEIVED_TEMPLATE },
  })
}

export const config: SubscriberConfig = {
  event: "order.return_received",
}
