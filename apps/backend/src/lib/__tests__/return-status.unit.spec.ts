import { getReturnRefunds, isLabelUrl, readReturnMetadata, shipByDate } from "../return-status"

describe("getReturnRefunds", () => {
  const payments = (...entries: { id: string; captured: number[]; refunded: number[] }[]) => [
    { payments: entries.map(({ id, captured, refunded }) => ({ id, captures: captured.map((amount) => ({ amount })), refunds: refunded.map((amount) => ({ amount })) })) },
  ]

  it("refunds what the shop owes after the return", () => {
    expect(getReturnRefunds({ summary: { pending_difference: -19.99 }, payment_collections: payments({ id: "pay_1", captured: [54], refunded: [] }) }))
      .toEqual([{ payment_id: "pay_1", amount: 19.99 }])
  })

  it("refunds nothing when nothing is owed, e.g. staff refunded before the parcel arrived", () => {
    expect(getReturnRefunds({ summary: { pending_difference: 0 }, payment_collections: payments({ id: "pay_1", captured: [2.42], refunded: [1.21] }) })).toEqual([])
    expect(getReturnRefunds({ summary: { pending_difference: 5 }, payment_collections: payments({ id: "pay_1", captured: [10], refunded: [] }) })).toEqual([])
    expect(getReturnRefunds({ summary: null, payment_collections: null })).toEqual([])
  })

  it("splits over payments by what each can still refund", () => {
    const order = {
      summary: { pending_difference: "-30" },
      payment_collections: payments({ id: "pay_1", captured: [20], refunded: [5] }, { id: "pay_2", captured: [40], refunded: [] }),
    }
    expect(getReturnRefunds(order)).toEqual([
      { payment_id: "pay_1", amount: 15 },
      { payment_id: "pay_2", amount: 15 },
    ])
  })

  it("never refunds more than was captured", () => {
    expect(getReturnRefunds({ summary: { pending_difference: -100 }, payment_collections: payments({ id: "pay_1", captured: [10.1, 0.2], refunded: [0.1] }) }))
      .toEqual([{ payment_id: "pay_1", amount: 10.2 }])
  })
})

describe("return metadata", () => {
  it("reads only the known string keys", () => {
    expect(readReturnMetadata({ label_url: "https://x/label.pdf", decline_reason: 5, other: "x" })).toEqual({
      label_url: "https://x/label.pdf",
      label_sent_at: undefined,
      ship_by: undefined,
      declined_at: undefined,
      decline_reason: undefined,
      canceled_by_customer_at: undefined,
    })
    expect(readReturnMetadata(null).label_url).toBeUndefined()
  })

  it("accepts only http(s) label links", () => {
    expect(isLabelUrl("https://shop.example/static/label.pdf")).toBe(true)
    expect(isLabelUrl("javascript:alert(1)")).toBe(false)
    expect(isLabelUrl("not a url")).toBe(false)
    expect(isLabelUrl(42)).toBe(false)
  })

  it("gives customers 14 days to ship", () => {
    expect(shipByDate(new Date("2026-12-01T10:00:00.000Z"))).toBe("2026-12-15T10:00:00.000Z")
  })
})
