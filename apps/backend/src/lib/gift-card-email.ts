import type { BigNumberValue } from "@medusajs/framework/types"
import { Templates } from "./email"
import type { EmailGiftCard } from "./email-props"
import { EMAIL_ORDER_FIELDS, type EmailMessage, type EmailOrderQueryResult, greetingName, orderEmailLocale, recipient, toEmailOrder } from "./email-query"
import { type Nullable, present, toIso, toNumber } from "./query-values"

// Builds the gift card email (src/modules/resend/emails/gift-card.tsx, props in email-props.ts) from the
// order and the gift cards the loyalty plugin created for it, as src/workflows/send-gift-card-notification.ts
// queries them.

export const GIFT_CARD_FIELDS = ["id", "code", "value", "currency_code", "expires_at", "created_at", "line_item_id"]

// The order the email is about, with its lines, which say how many cards were bought.
export const GIFT_CARD_ORDER_FIELDS = [...EMAIL_ORDER_FIELDS, "items.id", "items.quantity"]

export type GiftCardOrderQueryResult = EmailOrderQueryResult & {
  items?: Nullable<Nullable<{ id: string; quantity?: Nullable<BigNumberValue> }>[]>
}

// The plugin links each gift card to the order it was bought on through its reference.
export const orderGiftCardFilters = (orderId: string) => ({ reference: "order", reference_id: orderId })

export type GiftCardQueryResult = {
  code?: Nullable<string>
  value?: Nullable<BigNumberValue>
  currency_code?: Nullable<string>
  expires_at?: Nullable<Date | string>
  created_at?: Nullable<Date | string>
  line_item_id?: Nullable<string>
}

// The cards the customer bought: per order line, the first ones created, as many as its quantity. The loyalty plugin
// creates a second set when Medusa runs its order.placed subscriber twice (the server was killed during the first run).
export function purchasedGiftCards<T extends GiftCardQueryResult>(order: GiftCardOrderQueryResult, giftCards: Nullable<Nullable<T>[]>): T[] {
  const left = new Map(present(order.items).map((item) => [item.id, toNumber(item.quantity)]))

  return present(giftCards)
    .sort((a, b) => new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime())
    .filter((card) => {
      const remaining = card.line_item_id ? left.get(card.line_item_id) : undefined
      if (!card.line_item_id || remaining === undefined) {
        return true
      }
      left.set(card.line_item_id, remaining - 1)
      return remaining > 0
    })
}

// The gift cards bought on the order in the order they were created, or null when there are none or no email address.
export function buildGiftCardEmail(
  order: Nullable<GiftCardOrderQueryResult>,
  giftCards: Nullable<Nullable<GiftCardQueryResult>[]>
): EmailMessage<typeof Templates.GIFT_CARD> | null {
  const to = recipient(order)
  const cards: EmailGiftCard[] = (order ? purchasedGiftCards(order, giftCards) : [])
    .filter((card) => card.code)
    .map((card) => ({
      code: card.code!,
      value: toNumber(card.value),
      currency_code: card.currency_code || order?.currency_code || "eur",
      expires_at: toIso(card.expires_at),
    }))

  if (!order || !to || !cards.length) {
    return null
  }

  return {
    to,
    template: Templates.GIFT_CARD,
    idempotency_key: `${Templates.GIFT_CARD}/${order.id}`,
    data: { order: toEmailOrder(order), customer_name: greetingName(order, to), gift_cards: cards, locale: orderEmailLocale(order) },
  }
}

// The loyalty plugin creates an order's gift cards in its own order.placed subscriber, which runs next
// to ours, so the cards may not exist yet. Reads them until all `expected` are there or the attempts run
// out, and returns what was found last.
export async function waitForGiftCards<T>(
  read: () => Promise<T[]>,
  expected: number,
  { attempts = 30, delayMs = 2000 }: { attempts?: number; delayMs?: number } = {}
): Promise<T[]> {
  let cards: T[] = []

  for (let attempt = 1; attempt <= attempts; attempt++) {
    cards = await read()

    if (cards.length >= expected || attempt === attempts) {
      break
    }

    await new Promise((resolve) => setTimeout(resolve, delayMs))
  }

  return cards
}
