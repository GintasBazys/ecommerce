import { describeReceivedItem, describeRequestedItem } from "../../modules/resend/return-items"
import { Templates } from "../email"
import { buildReturnEmail as build, ReturnQueryResult } from "../return-email"

const buildReturnEmail = (orderReturn: ReturnQueryResult) => build(orderReturn, Templates.RETURN_RECEIVED)

const orderReturn = (overrides: Partial<ReturnQueryResult> = {}): ReturnQueryResult => ({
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
    payment_collections: [{ refunded_amount: 1.25 }, null, { refunded_amount: "0.75" }],
  },
  ...overrides,
})

describe("buildReturnEmail", () => {
  it("builds the recipient and template data from the return and its order", () => {
    expect(buildReturnEmail(orderReturn())).toEqual({
      to: "ada@example.com",
      template: "return-received",
      data: {
        order: { id: "order_1", display_id: 1042, currency_code: "eur" },
        customer_name: "Ada",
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

describe("describeReceivedItem", () => {
  const item = buildReturnEmail(orderReturn())!.data.return.items[0]

  it("mentions damaged items only when there are some", () => {
    expect(describeReceivedItem({ ...item, received_quantity: 2 })).toBe("Received 2 of 2")
    expect(describeReceivedItem({ ...item, received_quantity: 2, damaged_quantity: 1 })).toBe("Received 2 of 2 • 1 arrived damaged")
  })
})

describe("describeRequestedItem", () => {
  const item = buildReturnEmail(orderReturn())!.data.return.items[0]

  it("shows the quantity and, when given, the reason", () => {
    expect(describeRequestedItem({ ...item, quantity: 1, reason: "Wrong size or fit" })).toBe("Qty 1 • Wrong size or fit")
    expect(describeRequestedItem({ ...item, quantity: 2, reason: null })).toBe("Qty 2")
  })
})
