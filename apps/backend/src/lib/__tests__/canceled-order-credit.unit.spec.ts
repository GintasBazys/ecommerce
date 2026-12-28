import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { creditToReturn } from "../canceled-order-credit"

type Transaction = { account_id: string; amount: number }

function containerWith(cartId: string | null, taken: Transaction[] = [], returned: Transaction[] = []) {
  const graph = jest.fn(async ({ entity, filters }: { entity: string; filters: { type?: string } }) => {
    if (entity === "order_cart") {
      return { data: cartId ? [{ cart_id: cartId }] : [] }
    }
    return { data: filters.type === "debit" ? taken : returned }
  })
  return { graph, container: { resolve: (key: string) => (key === ContainerRegistrationKeys.QUERY ? { graph } : undefined) } as never }
}

const card = { account_id: "acc_card", amount: 25.3 }
const store = { account_id: "acc_store", amount: 10 }

describe("the credit of a cancelled order", () => {
  it("goes back to each account it was taken from", async () => {
    const { container, graph } = containerWith("cart_1", [card, store])

    await expect(creditToReturn(container, "order_1")).resolves.toEqual([card, store])
    expect(graph).toHaveBeenCalledWith(expect.objectContaining({ filters: { type: "debit", reference: "cart", reference_id: "cart_1" } }))
    expect(graph).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { type: "credit", reference: ["order", "order-canceled"], reference_id: "order_1" } })
    )
  })

  it("leaves out what was already given back, also to another account", async () => {
    await expect(creditToReturn(containerWith("cart_1", [card, store], [card, store]).container, "order_1")).resolves.toEqual([])
    // Staff refunded part of the gift card to the customer's store credit.
    await expect(creditToReturn(containerWith("cart_1", [card], [{ account_id: "acc_store", amount: 5.1 }]).container, "order_1")).resolves.toEqual([
      { account_id: "acc_card", amount: 20.2 },
    ])
    await expect(creditToReturn(containerWith("cart_1", [store], [{ account_id: "acc_store", amount: 12 }]).container, "order_1")).resolves.toEqual([])
  })

  it("is nothing for an order without a cart, such as a draft order", async () => {
    await expect(creditToReturn(containerWith(null).container, "order_1")).resolves.toEqual([])
  })
})
