import type { MedusaRequestHandler } from "@medusajs/framework/http"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { orderGiftCardFilters } from "./gift-card-email"
import { type Nullable, present } from "./query-values"

// What happens to the gift cards bought on an order when staff cancel it. The money goes back to the customer, so the
// cards must stop working: unused ones are emptied after the cancel (src/workflows/hooks/void-canceled-gift-cards.ts),
// and an order with a used one can't be cancelled.
//
// The loyalty plugin marks every card "redeemed" as soon as it is made, so its status doesn't say whether it was used.
// The store credit account behind the card does: spending it, or moving it to a customer's store credit, is a debit.

type GiftCardAccountQueryResult = { id: string; store_credit_account?: Nullable<{ id: string; balance: number; debits: number }> }

export type GiftCardAccount = { gift_card_id: string; account_id: string; balance: number; used: boolean }

export async function orderGiftCardAccounts(container: MedusaContainer, orderId: string): Promise<GiftCardAccount[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "gift_card",
    // The plugin works out the balance and debits from the account's transactions.
    fields: ["id", "store_credit_account.id", "store_credit_account.balance", "store_credit_account.debits"],
    filters: orderGiftCardFilters(orderId),
  })

  return present(data as unknown as GiftCardAccountQueryResult[]).flatMap(({ id, store_credit_account: account }) =>
    account ? [{ gift_card_id: id, account_id: account.id, balance: account.balance, used: account.debits > 0 }] : []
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
