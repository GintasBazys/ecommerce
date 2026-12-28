import type { BigNumberValue, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MathBN } from "@medusajs/framework/utils"
import { type Nullable, present } from "./query-values"

// The gift card and store credit an order was paid with, which Medusa's cancel doesn't give back: it only refunds
// payments. src/workflows/hooks/order-canceled.ts puts it back on the accounts it came from.

// Marks what a cancel did to an account, with the order's id as `reference_id`.
export const ORDER_CANCELED_REFERENCE = "order-canceled"

export type AccountCredit = { account_id: string; amount: number }

type TransactionQueryResult = { account_id: string; amount: BigNumberValue }

// What is still to be given back, per account. The loyalty plugin takes the credit when the cart is completed, marked with
// the cart. Staff can give some of it back as store credit before the cancel, which the plugin marks with the order.
export async function creditToReturn(container: MedusaContainer, orderId: string): Promise<AccountCredit[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: links } = await query.graph({ entity: "order_cart", fields: ["cart_id"], filters: { order_id: orderId } })
  const cartId = (links[0] as Nullable<{ cart_id: string }>)?.cart_id
  if (!cartId) {
    return []
  }

  const transactions = async (filters: { type: "credit" | "debit"; reference: string | string[]; reference_id: string }) => {
    const { data } = await query.graph({ entity: "account_transaction", fields: ["account_id", "amount"], filters })
    return present(data as unknown as TransactionQueryResult[])
  }
  const [taken, returned] = await Promise.all([
    transactions({ type: "debit", reference: "cart", reference_id: cartId }),
    transactions({ type: "credit", reference: ["order", ORDER_CANCELED_REFERENCE], reference_id: orderId }),
  ])

  // Credit given back earlier may be on another account than the one it came from, so it counts against all of them.
  let covered = returned.reduce((sum, { amount }) => MathBN.add(sum, amount), MathBN.convert(0))
  return taken.flatMap(({ account_id, amount }) => {
    const used = MathBN.min(covered, amount)
    covered = MathBN.sub(covered, used)
    const left = MathBN.sub(amount, used).toNumber()
    return left > 0 ? [{ account_id, amount: left }] : []
  })
}
