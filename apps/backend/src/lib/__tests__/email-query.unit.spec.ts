import { Templates } from "../email"
import { REFUNDED_FIELDS, toNotifications } from "../email-query"
import { FULFILLMENT_EMAIL_FIELDS, ORDER_EMAIL_FIELDS } from "../order-email"
import { REFUND_EMAIL_FIELDS } from "../refund-email"
import { RETURN_EMAIL_FIELDS } from "../return-email"

describe("toNotifications", () => {
  it("makes one email notification of a message, and none of null", () => {
    expect(toNotifications({ to: "ada@example.com", template: Templates.PASSWORD_RESET, data: { reset_url: "https://x" } })).toEqual([
      { to: "ada@example.com", channel: "email", template: "password-reset", data: { reset_url: "https://x" } },
    ])
    expect(toNotifications(null)).toEqual([])
  })

  it("only accepts a template's own props (checked by type-check)", () => {
    // @ts-expect-error the password reset email doesn't take the welcome email's props
    const mismatched = toNotifications({ to: "ada@example.com", template: Templates.PASSWORD_RESET, data: { first_name: "Ada" } })
    expect(mismatched).toHaveLength(1)
  })
})

describe("queried fields", () => {
  it("fetch the order's refunds only for the emails that show them", () => {
    const refunded = REFUNDED_FIELDS[0]
    expect(ORDER_EMAIL_FIELDS.some((field) => field.includes("payment_collections"))).toBe(false)
    expect(FULFILLMENT_EMAIL_FIELDS.some((field) => field.includes("payment_collections"))).toBe(false)
    expect(RETURN_EMAIL_FIELDS).toContain(`order.${refunded}`)
    expect(REFUND_EMAIL_FIELDS).toContain(`payment_collection.order.${refunded}`)
  })
})
