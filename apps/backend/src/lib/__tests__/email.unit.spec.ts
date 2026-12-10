import { formatDate, formatPrice, getEmailLinks, getSupportEmail, isTemplate, Templates } from "../email"
import { getEmailSubject } from "../email-subjects"

const order = { id: "order_1", display_id: 1042, currency_code: "eur" }

describe("getEmailSubject", () => {
  it("names the order number in every order email", () => {
    expect(getEmailSubject(Templates.ORDER_PLACED, { order })).toBe("Order #1042 confirmed")
    expect(getEmailSubject(Templates.ORDER_FULFILLED, { order })).toBe("Your order #1042 is being prepared")
    expect(getEmailSubject(Templates.ORDER_SHIPPED, { order })).toBe("Your order #1042 has shipped")
    expect(getEmailSubject(Templates.ORDER_DELIVERED, { order })).toBe("Your order #1042 has been delivered")
    expect(getEmailSubject(Templates.ORDER_CANCELED, { order })).toBe("Your order #1042 has been cancelled")
    expect(getEmailSubject(Templates.RETURN_LABEL, { order })).toBe("Your return label is ready (order #1042)")
    expect(getEmailSubject(Templates.ORDER_REFUNDED, { order })).toBe("Your refund for order #1042 is on its way")
  })

  it("has a subject for the account and product emails", () => {
    expect(getEmailSubject(Templates.PASSWORD_RESET)).toBe("Reset your Medusa Commerce password")
    expect(getEmailSubject(Templates.CUSTOMER_WELCOME)).toBe("Welcome to Medusa Commerce")
    expect(getEmailSubject(Templates.BACK_IN_STOCK, { product_title: "Linen Pants" })).toBe("Linen Pants is back in stock")
  })

  it("covers every template and rejects unknown ones", () => {
    for (const template of Object.values(Templates)) {
      expect(getEmailSubject(template, { order })).toBeTruthy()
    }
    expect(() => getEmailSubject("new-email" as never)).toThrow("Unknown email template")
    expect(isTemplate("order-shipped")).toBe(true)
    expect(isTemplate("new-email")).toBe(false)
  })
})

describe("formatting", () => {
  it("formats prices in the order currency and dates in en-GB", () => {
    expect(formatPrice(133.99, "eur")).toBe("€133.99")
    expect(formatPrice(5, "GBP")).toBe("£5.00")
    expect(formatDate("2026-12-03T10:00:00.000Z")).toBe("3 December 2026")
    expect(formatDate(null)).toBeNull()
  })
})

describe("links and support address", () => {
  const originalEnv = process.env

  afterEach(() => {
    process.env = originalEnv
  })

  it("points at the storefront pages", () => {
    const links = getEmailLinks("https://shop.example.com")
    expect(links.orderStatus("order_1")).toBe("https://shop.example.com/order-status/order_1")
    expect(links.accountOrder("order_1")).toBe("https://shop.example.com/account/orders/order_1")
    expect(links.productReviews("linen pants")).toBe("https://shop.example.com/product/linen%20pants#reviews")
    expect(links.returns).toBe("https://shop.example.com/returns")
    expect(links.shipping).toBe("https://shop.example.com/shipping")
    expect(links.resetPassword("https://shop.example.com", "tok", "a+b@example.com")).toBe(
      "https://shop.example.com/reset-password?token=tok&email=a%2Bb%40example.com"
    )
  })

  it("uses STOREFRONT_URL by default", () => {
    process.env = { ...originalEnv, STOREFRONT_URL: "https://shop.example.com/" }
    expect(getEmailLinks().shop).toBe("https://shop.example.com")
  })

  it("prefers SUPPORT_EMAIL over the sending address", () => {
    process.env = { ...originalEnv, SUPPORT_EMAIL: "help@example.com", RESEND_FROM_EMAIL: "shop@example.com" }
    expect(getSupportEmail()).toBe("help@example.com")
    process.env = { ...originalEnv, SUPPORT_EMAIL: "", RESEND_FROM_EMAIL: "shop@example.com" }
    expect(getSupportEmail()).toBe("shop@example.com")
  })
})
