import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, OrderWorkflowEvents } from "@medusajs/framework/utils"
import { orderGiftCardFilters, waitForGiftCards } from "../lib/gift-card-email"
import { sendGiftCardNotificationWorkflow } from "../workflows/send-gift-card-notification"

type GiftCardItem = { quantity?: number | null; product?: { is_giftcard?: boolean | null } | null } | null

// Emails the buyer the codes of the gift cards on a placed order. The loyalty plugin creates the cards
// (one per unit) in its own order.placed subscriber and emits no event when it is done, so this waits
// for them first. Sent even when the order has no_notification set, like the order confirmation: the
// email is how the cards are delivered.
export default async function giftCardsPurchasedHandler({ event: { data }, container }: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)

  const {
    data: [order],
  } = await query.graph({ entity: "order", fields: ["id", "items.quantity", "items.product.is_giftcard"], filters: { id: data.id } })
  const expected = ((order?.items ?? []) as GiftCardItem[])
    .filter((item) => item?.product?.is_giftcard)
    .reduce((sum, item) => sum + Number(item?.quantity ?? 0), 0)

  if (!expected) {
    return
  }

  const cards = await waitForGiftCards(async () => {
    const { data: giftCards } = await query.graph({ entity: "gift_card", fields: ["id"], filters: orderGiftCardFilters(data.id) })
    return giftCards
  }, expected)

  if (!cards.length) {
    logger.warn(`Gift card email not sent for order ${data.id}: none of its ${expected} gift cards were created.`)
    return
  }

  if (cards.length < expected) {
    logger.warn(`Gift card email for order ${data.id} lists ${cards.length} of ${expected} gift cards: the rest were not created in time.`)
  }

  if (cards.length > expected) {
    logger.warn(`Order ${data.id} has ${cards.length} gift cards for ${expected} bought. Its email lists only the bought ones, but the rest can be spent too.`)
  }

  await sendGiftCardNotificationWorkflow(container).run({ input: { order_id: data.id } })
}

export const config: SubscriberConfig = {
  event: OrderWorkflowEvents.PLACED,
}
