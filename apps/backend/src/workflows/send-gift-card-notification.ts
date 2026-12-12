import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { useQueryGraphStep } from "@medusajs/medusa/core-flows"
import { toNotifications } from "../lib/email-query"
import { buildGiftCardEmail, GIFT_CARD_FIELDS, GIFT_CARD_ORDER_FIELDS, GiftCardQueryResult } from "../lib/gift-card-email"
import { EmailOrderQueryResult } from "../lib/email-query"
import { sendNotificationStep } from "./steps/send-notification"

// Emails the codes of the gift cards bought on an order (src/subscribers/gift-cards-purchased.ts).
// Nothing is sent for an order without an email address or without gift cards.
export const sendGiftCardNotificationWorkflow = createWorkflow(
  "send-gift-card-notification",
  ({ order_id }: { order_id: string }) => {
    const { data: orders } = useQueryGraphStep({
      entity: "order",
      fields: GIFT_CARD_ORDER_FIELDS,
      filters: { id: order_id },
      options: { throwIfKeyNotFound: true },
    })

    const { data: giftCards } = useQueryGraphStep({
      entity: "gift_card",
      fields: GIFT_CARD_FIELDS,
      filters: { reference: "order", reference_id: order_id },
    }).config({ name: "query-gift-cards" })

    const notifications = transform({ orders, giftCards }, ({ orders, giftCards }) =>
      toNotifications(buildGiftCardEmail(orders[0] as EmailOrderQueryResult, giftCards as GiftCardQueryResult[]))
    )

    return new WorkflowResponse(sendNotificationStep(notifications))
  }
)
