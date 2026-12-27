import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { orderGiftCardAccounts, refuseCancelWithUsedGiftCards } from "../canceled-order-gift-cards"

type Transaction = { type: string; amount: number | string } | null

function containerWith(...cards: (Transaction[] | null)[]) {
  const graph = jest.fn().mockResolvedValue({
    data: cards.map((transactions, index) => ({
      id: `gcard_${index}`,
      store_credit_account: transactions && { id: `sc_acc_${index}`, transactions },
    })),
  })
  return { graph, container: { resolve: (key: string) => (key === ContainerRegistrationKeys.QUERY ? { graph } : undefined) } as never }
}

const credit = { type: "credit", amount: 50 }
const cancel = async (container: never) => {
  const next = jest.fn()
  await refuseCancelWithUsedGiftCards({ params: { id: "order_1" }, scope: container } as never, {} as never, next)
  return next
}

describe("gift cards of a cancelled order", () => {
  it("counts a card as used once anything was taken from it", async () => {
    const { container, graph } = containerWith([credit], [credit, null, { type: "debit", amount: "12.5" }], null)

    const accounts = await orderGiftCardAccounts(container, "order_1")

    expect(graph).toHaveBeenCalledWith(expect.objectContaining({ entity: "gift_card", filters: { reference: "order", reference_id: "order_1" } }))
    expect(accounts.map(({ gift_card_id, balance, used }) => [gift_card_id, Number(balance), used])).toEqual([
      ["gcard_0", 50, false],
      ["gcard_1", 37.5, true],
    ])
  })

  it("lets an order without used cards be cancelled", async () => {
    expect(await cancel(containerWith([credit]).container)).toHaveBeenCalledWith()
    expect(await cancel(containerWith().container)).toHaveBeenCalledWith()
  })

  it("refuses to cancel an order with a used card", async () => {
    await expect(cancel(containerWith([credit], [credit, { type: "debit", amount: 1 }]).container)).rejects.toMatchObject({
      type: "not_allowed",
      message: expect.stringContaining("already been used"),
    })
  })
})
