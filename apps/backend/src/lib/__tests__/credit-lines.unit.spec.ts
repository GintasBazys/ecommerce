import { orderTotalRows } from "../../modules/resend/email-layout"
import { creditTotals } from "../credit-lines"

describe("creditTotals", () => {
  it("splits an order's credit lines into gift cards, store credit and refunds", () => {
    expect(
      creditTotals([
        { reference: "gift-card", amount: 20 },
        { reference: "gift-card", amount: "5.5" },
        { reference: "store-credit", amount: 12 },
        { reference: "payment_collection", amount: 99 },
        null,
      ])
    ).toEqual({ gift_cards: 25.5, store_credit: 12, refunds: 99 })
  })

  it("is zero without credit lines", () => {
    expect(creditTotals(null)).toEqual({ gift_cards: 0, store_credit: 0, refunds: 0 })
  })
})

describe("orderTotalRows", () => {
  const base = { subtotal: 50, shipping: 0, discount: 0, tax: 0, gift_cards: 0, store_credit: 0, total: 50 }

  it("lists gift cards and store credit before the total when they paid something", () => {
    const rows = orderTotalRows({ ...base, gift_cards: 30, store_credit: 20, total: 0 }, "eur")

    expect(rows.map((row) => row.label)).toEqual(["Subtotal", "Shipping", "Gift cards", "Store credit", "Total"])
    expect(rows[2]?.value).toBe("−€30.00")
  })

  it("leaves them out otherwise", () => {
    expect(orderTotalRows(base, "eur").map((row) => row.label)).toEqual(["Subtotal", "Shipping", "Total"])
  })
})
