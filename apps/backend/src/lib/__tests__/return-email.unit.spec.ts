import { Templates } from "../email"
import { buildReturnEmail as build, ReturnQueryResult } from "../return-email"

const buildReturnEmail = (orderReturn: ReturnQueryResult) => build(orderReturn, Templates.RETURN_RECEIVED)

const orderReturn = (overrides: Partial<ReturnQueryResult> = {}): ReturnQueryResult => ({
  id: "return_1",
  display_id: 3,
  requested_at: new Date("2026-12-01T10:00:00.000Z"),
  received_at: null,
  items: [
    {
      id: "retitem_1",
      quantity: 2,
      received_quantity: 0,
      damaged_quantity: 0,
      note: "Too small",
      reason: { label: "Wrong size or fit" },
      item: { title: "M / Black", product_title: "Medusa T-Shirt", variant_title: "M / Black", thumbnail: null },
    },
    null,
  ],
  order: {
    id: "order_1",
    display_id: 1042,
    email: " ada@example.com ",
    currency_code: "eur",
    customer: { first_name: "Ada" },
    shipping_address: { first_name: "Shipping" },
    payment_collections: [
      { payments: [{ refunds: [{ amount: 1.25, created_at: "2026-12-03T10:00:00.000Z" }, null] }, null] },
      null,
      { payments: [{ refunds: [{ amount: "0.75", created_at: new Date("2026-12-04T10:00:00.000Z") }] }] },
    ],
  },
  ...overrides,
})

describe("buildReturnEmail", () => {
  it("builds the recipient and template data from the return and its order", () => {
    expect(buildReturnEmail(orderReturn())).toEqual({
      to: "ada@example.com",
      template: "return-received",
      idempotency_key: "return-received/return_1/0",
      data: {
        order: { id: "order_1", display_id: 1042, currency_code: "eur" },
        customer_name: "Ada",
        locale: "en",
        refunded_total: 2,
        return: {
          display_id: 3,
          requested_at: "2026-12-01T10:00:00.000Z",
          received_at: null,
          label_url: null,
          ship_by: null,
          decline_reason: null,
          items: [
            {
              id: "retitem_1",
              title: "Medusa T-Shirt",
              variant_title: "M / Black",
              thumbnail: null,
              quantity: 2,
              received_quantity: 0,
              damaged_quantity: 0,
              reason: "Wrong size or fit",
              note: "Too small",
            },
          ],
        },
      },
    })
  })

  it("leaves out refunds made before the return was requested", () => {
    const payments = [{ refunds: [{ amount: 10, created_at: "2026-11-20T10:00:00.000Z" }] }]
    const order = { ...orderReturn().order!, payment_collections: [{ payments }] }
    expect(buildReturnEmail(orderReturn({ order }))?.data.refunded_total).toBe(0)
  })

  it("is one email per arrived parcel, sent label and decision", () => {
    const [item] = orderReturn().items!
    const key = (template: Parameters<typeof build>[1], overrides: Partial<ReturnQueryResult> = {}) => build(orderReturn(overrides), template)?.idempotency_key
    expect(key(Templates.RETURN_REQUESTED)).toBe("return-requested/return_1")
    expect(key(Templates.RETURN_RECEIVED, { items: [{ ...item!, received_quantity: 1 }] })).toBe("return-received/return_1/1")
    expect(key(Templates.RETURN_LABEL, { metadata: { label_sent_at: "2026-12-02T10:00:00.000Z" } })).toBe("return-label/return_1/2026-12-02T10:00:00.000Z")
    expect(key(Templates.RETURN_DECLINED, { metadata: { declined_at: "2026-12-02T10:00:00.000Z" } })).toBe("return-declined/return_1/2026-12-02T10:00:00.000Z")
  })

  it("writes in the language the order was placed in", () => {
    const base = orderReturn().order!
    expect(buildReturnEmail(orderReturn({ order: { ...base, locale: "lt-LT" } }))?.data.locale).toBe("lt")
    expect(buildReturnEmail(orderReturn({ order: { ...base, locale: null } }))?.data.locale).toBe("en")
  })

  it("falls back to the shipping name, then the email, for the greeting", () => {
    const base = orderReturn().order!
    expect(buildReturnEmail(orderReturn({ order: { ...base, customer: null } }))?.data.customer_name).toBe("Shipping")
    expect(buildReturnEmail(orderReturn({ order: { ...base, customer: null, shipping_address: null } }))?.data.customer_name).toBe("ada")
  })

  it("includes the label and decline details from the return's metadata", () => {
    const metadata = { label_url: "https://x/label.pdf", ship_by: "2026-12-15T10:00:00.000Z", decline_reason: "Worn" }
    expect(buildReturnEmail(orderReturn({ metadata }))?.data.return).toMatchObject({
      label_url: "https://x/label.pdf",
      ship_by: "2026-12-15T10:00:00.000Z",
      decline_reason: "Worn",
    })
  })

  it("returns null when the order has no email", () => {
    expect(buildReturnEmail(orderReturn({ order: { ...orderReturn().order!, email: null } }))).toBeNull()
    expect(buildReturnEmail(orderReturn({ order: null }))).toBeNull()
  })
})
