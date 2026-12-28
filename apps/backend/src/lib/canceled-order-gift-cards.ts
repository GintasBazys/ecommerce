import type { MedusaRequestHandler } from "@medusajs/framework/http"
import type { BigNumberValue, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { orderGiftCardFilters } from "./gift-card-email"
import { type Nullable, present, toNumber } from "./query-values"

// What happens to the gift cards bought on an order when staff cancel it. The money goes back to the customer, so the
// cards must stop working: unused ones are emptied after the cancel (src/workflows/hooks/order-canceled.ts),
// and an order with a used one can't be cancelled.
//
// The loyalty plugin marks every card "redeemed" as soon as it is made, so its status doesn't say whether it was used.
// The store credit account behind the card does: spending it, or moving it to a customer's store credit, leaves less on it
// than the card's value. Credit that came back from another cancelled order makes the card unused again.

type GiftCardAccountQueryResult = { id: string; value: BigNumberValue; store_credit_account?: Nullable<{ id: string; balance: number }> }

export type GiftCardAccount = { gift_card_id: string; account_id: string; balance: number; used: boolean }

export async function orderGiftCardAccounts(container: MedusaContainer, orderId: string): Promise<GiftCardAccount[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "gift_card",
    // The plugin works out the balance from the account's transactions.
    fields: ["id", "value", "store_credit_account.id", "store_credit_account.balance"],
    filters: orderGiftCardFilters(orderId),
  })

  return present(data as unknown as GiftCardAccountQueryResult[]).flatMap(({ id, value, store_credit_account: account }) =>
    account ? [{ gift_card_id: id, account_id: account.id, balance: account.balance, used: account.balance < toNumber(value) }] : []
  )
}

// In front of Medusa's POST /admin/orders/:id/cancel, whose workflow refunds the payment before its only hook.
export const refuseCancelWithUsedGiftCards: MedusaRequestHandler = async (req, _res, next) => {
  const used = (await orderGiftCardAccounts(req.scope, req.params.id)).filter((account) => account.used)

  if (used.length) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "This order can't be cancelled because a gift card bought on it has already been used. Refund the rest of the order from its payment instead."
    )
  }
  next()
}
