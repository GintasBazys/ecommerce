import {
  buildFulfillmentEmail,
  buildOrderCanceledEmail,
  buildOrderPlacedEmail,
  formatAddress,
  FulfillmentQueryResult,
  OrderEmailQueryResult,
} from "../order-email"

const order = (overrides: Partial<OrderEmailQueryResult> = {}): OrderEmailQueryResult => ({
  id: "order_1",
  display_id: 1042,
  email: " ada@example.com ",
  currency_code: "eur",
  created_at: new Date("2026-12-01T09:00:00.000Z"),
  item_subtotal: 139,
  shipping_subtotal: "4.99",
  discount_subtotal: 10,
  tax_total: 0,
  total: 133.99,
  customer: { first_name: "Ada" },
  shipping_address: { first_name: "Ada", last_name: "Lovelace", address_1: "Gedimino pr. 1", postal_code: "01103", city: "Vilnius", country_code: "lt" },
  shipping_methods: [{ name: "Standard delivery" }],
  items: [
    { id: "item_1", title: "M / Black", product_title: "T-Shirt", variant_title: "M / Black", thumbnail: "https://cdn.example.com/t.jpg", product_handle: "t-shirt", quantity: 2, subtotal: 50, detail: { fulfilled_quantity: 2, shipped_quantity: 2 } },
    { id: "item_2", title: "Linen Pants", variant_title: null, quantity: 1, subtotal: 89, detail: { fulfilled_quantity: 0, shipped_quantity: 0 } },
  ],
  ...overrides,
})

const fulfillment = (overrides: Partial<FulfillmentQueryResult> = {}): FulfillmentQueryResult => ({
  id: "ful_1",
  created_at: "2026-12-02T10:00:00.000Z",
  shipped_at: "2026-12-03T10:00:00.000Z",
  delivered_at: null,
  labels: [
    { tracking_number: " JJD123 ", tracking_url: "https://track.example.com/JJD123" },
    { tracking_number: "NOURL", tracking_url: "javascript:alert(1)" },
    { tracking_number: "", tracking_url: "https://track.example.com" },
  ],
  items: [{ line_item_id: "item_1", title: "T-Shirt", quantity: 2 }],
  shipping_option: { name: "DHL Standard" },
  order: order(),
  ...overrides,
})

describe("formatAddress", () => {
  it("lists the filled-in address lines", () => {
    expect(formatAddress(order().shipping_address)).toEqual(["Ada Lovelace", "Gedimino pr. 1", "01103 Vilnius", "LT"])
    expect(formatAddress(null)).toEqual([])
  })
})

describe("buildOrderPlacedEmail", () => {
  it("builds the confirmation with items, totals and address", () => {
    const email = buildOrderPlacedEmail(order(), { invoiceAttached: true })

    expect(email?.to).toBe("ada@example.com")
    expect(email?.data).toMatchObject({
      order: { id: "order_1", display_id: 1042, currency_code: "eur", created_at: "2026-12-01T09:00:00.000Z" },
      customer_name: "Ada",
      totals: { subtotal: 139, shipping: 4.99, discount: 10, tax: 0, gift_cards: 0, store_credit: 0, total: 133.99 },
      shipping_method: "Standard delivery",
    })
    expect(email?.data.items[0]).toEqual({
      id: "item_1",
      title: "T-Shirt",
      variant_title: "M / Black",
      thumbnail: "https://cdn.example.com/t.jpg",
      quantity: 2,
      total: 50,
      product_handle: "t-shirt",
    })
  })

  it("sends nothing for an order without an email", () => {
    expect(buildOrderPlacedEmail(order({ email: null }), { invoiceAttached: true })).toBeNull()
  })

  it("is one email per order, saying whether the invoice is attached", () => {
    const email = buildOrderPlacedEmail(order(), { invoiceAttached: false })
    expect(email?.idempotency_key).toBe("order-placed/order_1")
    expect(email?.data.invoice_attached).toBe(false)
  })
})

describe("buildFulfillmentEmail", () => {
  it("lists this fulfillment's items, valid tracking links and what is still to come", () => {
    const email = buildFulfillmentEmail(fulfillment(), "order-shipped")
    expect(email?.template).toBe("order-shipped")

    expect(email?.data.items).toEqual([
      expect.objectContaining({ id: "item_1", title: "T-Shirt", quantity: 2, product_handle: "t-shirt" }),
    ])
    expect(email?.data.tracking).toEqual([
      { number: "JJD123", url: "https://track.example.com/JJD123" },
      { number: "NOURL", url: null },
    ])
    expect(email?.data.remaining_quantity).toBe(1)
    expect(email?.data.shipping_method).toBe("DHL Standard")
    expect(email?.data.date).toBe("2026-12-03T10:00:00.000Z")
  })

  it("counts what is still to come by the email's stage, including items packed but not shipped", () => {
    const packedNotShipped = order({
      items: [
        { id: "item_1", title: "T-Shirt", quantity: 2, subtotal: 50, detail: { fulfilled_quantity: 2, shipped_quantity: 1 } },
        { id: "item_2", title: "Linen Pants", quantity: 1, subtotal: 89, detail: { fulfilled_quantity: 1, shipped_quantity: 0 } },
      ],
    })
    expect(buildFulfillmentEmail(fulfillment({ order: packedNotShipped }), "order-fulfilled")?.data.remaining_quantity).toBe(0)
    expect(buildFulfillmentEmail(fulfillment({ order: packedNotShipped }), "order-shipped")?.data.remaining_quantity).toBe(2)
  })

  it("doesn't count gift cards as still to come, since they are emailed", () => {
    const withGiftCard = order({
      items: [
        { id: "item_1", title: "T-Shirt", quantity: 1, subtotal: 25, product: { is_giftcard: false }, detail: { shipped_quantity: 0 } },
        { id: "item_2", title: "Gift card", quantity: 2, subtotal: 50, product: { is_giftcard: true }, detail: { shipped_quantity: 0 } },
      ],
    })
    expect(buildFulfillmentEmail(fulfillment({ order: withGiftCard }), "order-shipped")?.data.remaining_quantity).toBe(1)
  })

  it("is one email per fulfillment and stage", () => {
    expect(buildFulfillmentEmail(fulfillment(), "order-shipped")?.idempotency_key).toBe("order-shipped/ful_1")
    expect(buildFulfillmentEmail(fulfillment(), "order-delivered")?.idempotency_key).toBe("order-delivered/ful_1")
  })

  it("dates each email by its own fulfillment timestamp", () => {
    expect(buildFulfillmentEmail(fulfillment(), "order-fulfilled")?.data.date).toBe("2026-12-02T10:00:00.000Z")
    expect(buildFulfillmentEmail(fulfillment({ delivered_at: "2026-12-05T10:00:00.000Z" }), "order-delivered")?.data.date).toBe(
      "2026-12-05T10:00:00.000Z"
    )
  })

  it("falls back to the fulfillment item title for items not on the order", () => {
    const email = buildFulfillmentEmail(fulfillment({ items: [{ line_item_id: null, title: "Gift card", quantity: 1 }] }), "order-fulfilled")
    expect(email?.data.items[0]).toMatchObject({ title: "Gift card", quantity: 1, thumbnail: null })
  })

  it("sends nothing when the order opted out of notifications or there is no order", () => {
    expect(buildFulfillmentEmail(fulfillment({ order: order({ no_notification: true }) }), "order-shipped")).toBeNull()
    expect(buildFulfillmentEmail(fulfillment({ order: null }), "order-delivered")).toBeNull()
  })
})

describe("buildOrderCanceledEmail", () => {
  it("builds the cancellation with the cancel date", () => {
    const email = buildOrderCanceledEmail(order({ canceled_at: "2026-12-02T08:30:00.000Z" }))
    expect(email?.data).toMatchObject({ date: "2026-12-02T08:30:00.000Z", customer_name: "Ada" })
    expect(email?.data.items).toHaveLength(2)
  })

  it("shows the total the order was placed for and what was refunded", () => {
    // Medusa records the refund as a credit line, which brings the order's total to zero.
    const email = buildOrderCanceledEmail({
      ...order({ total: 0, credit_lines: [{ reference: "gift-card", amount: 10 }, { reference: "payment_collection", amount: 123.99 }] }),
      payment_collections: [{ captured_amount: 123.99, refunded_amount: 123.99 }],
    }, [{ amount: 6 }, { amount: 4 }])
    expect(email?.data).toMatchObject({ totals: { gift_cards: 10, total: 123.99 }, refunded_total: 123.99, refund_due: 0, returned_credit: 10 })
    expect(email?.idempotency_key).toBe("order-canceled/order_1")
  })

  it("shows what is still to be refunded when the payment provider refused the refund", () => {
    const email = buildOrderCanceledEmail({ ...order(), payment_collections: [{ captured_amount: 123.99, refunded_amount: 0 }] })
    expect(email?.data).toMatchObject({ refunded_total: 0, refund_due: 123.99 })
  })

  it("skips orders that opted out of notifications", () => {
    expect(buildOrderCanceledEmail(order({ no_notification: true }))).toBeNull()
  })
})
