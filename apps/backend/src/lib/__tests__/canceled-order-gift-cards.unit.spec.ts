import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { orderGiftCardAccounts, refuseCancelWithUsedGiftCards } from "../canceled-order-gift-cards"

type Account = { balance: number; debits: number } | null

function containerWith(...cards: Account[]) {
  const graph = jest.fn().mockResolvedValue({
    data: cards.map((account, index) => ({ id: `gcard_${index}`, store_credit_account: account && { id: `sc_acc_${index}`, ...account } })),
  })
  return { graph, container: { resolve: (key: string) => (key === ContainerRegistrationKeys.QUERY ? { graph } : undefined) } as never }
}

const unused = { balance: 50, debits: 0 }
const used = { balance: 37.5, debits: 12.5 }
const cancel = async (container: never) => {
  const next = jest.fn()
  await refuseCancelWithUsedGiftCards({ params: { id: "order_1" }, scope: container } as never, {} as never, next)
  return next
}

describe("gift cards of a cancelled order", () => {
  it("counts a card as used once anything was taken from it", async () => {
    const { container, graph } = containerWith(unused, used, null)

    const accounts = await orderGiftCardAccounts(container, "order_1")

    expect(graph).toHaveBeenCalledWith(expect.objectContaining({ entity: "gift_card", filters: { reference: "order", reference_id: "order_1" } }))
    expect(accounts).toEqual([
      { gift_card_id: "gcard_0", account_id: "sc_acc_0", balance: 50, used: false },
      { gift_card_id: "gcard_1", account_id: "sc_acc_1", balance: 37.5, used: true },
    ])
  })

  it("lets an order without used cards be cancelled", async () => {
    expect(await cancel(containerWith(unused).container)).toHaveBeenCalledWith()
    expect(await cancel(containerWith().container)).toHaveBeenCalledWith()
  })

  it("refuses to cancel an order with a used card", async () => {
    await expect(cancel(containerWith(unused, used).container)).rejects.toMatchObject({
      type: "not_allowed",
      message: expect.stringContaining("already been used"),
    })
  })
})
