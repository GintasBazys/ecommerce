import { buildRefundEmail, getRefundEmailSubject, RefundQueryResult } from "../refund-email"

const payment = (overrides: Partial<RefundQueryResult> = {}): RefundQueryResult => ({
  refunds: [
    { id: "ref_old", amount: 0.5, created_at: "2026-12-08T10:00:00.000Z", refund_reason: null },
    null,
    { id: "ref_new", amount: "1.25", created_at: new Date("2026-12-09T17:35:27.000Z"), refund_reason: { label: "Return" } },
  ],
  payment_collection: {
    order: {
      id: "order_1",
      display_id: 70,
      email: "ada@example.com",
      currency_code: "eur",
      total: 2.5,
      customer: null,
      shipping_address: { first_name: "Ada" },
      payment_collections: [{ refunded_amount: 1.75 }],
    },
  },
  ...overrides,
})

describe("buildRefundEmail", () => {
  it("describes the newest refund with the order's refunded total", () => {
    expect(buildRefundEmail(payment())).toEqual({
      to: "ada@example.com",
      data: {
        order: { id: "order_1", display_id: 70, currency_code: "eur", total: 2.5 },
        customer_name: "Ada",
        refund: { amount: 1.25, created_at: "2026-12-09T17:35:27.000Z", reason: "Return" },
        refunded_total: 1.75,
      },
    })
  })

  it("returns null without a refund, an order or an email", () => {
    expect(buildRefundEmail(payment({ refunds: [] }))).toBeNull()
    expect(buildRefundEmail(payment({ payment_collection: { order: null } }))).toBeNull()
    expect(buildRefundEmail(payment({ payment_collection: { order: { ...payment().payment_collection!.order!, email: "" } } }))).toBeNull()
  })
})

describe("getRefundEmailSubject", () => {
  it("names the order when it can", () => {
    expect(getRefundEmailSubject(buildRefundEmail(payment())?.data)).toBe("Your refund for order #70 is on its way")
    expect(getRefundEmailSubject()).toBe("Your refund is on its way")
  })
})
