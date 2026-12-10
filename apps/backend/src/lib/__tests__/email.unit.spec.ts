import { isTemplate } from "../../modules/resend/templates"
import { formatDate, formatPrice, getEmailLinks, getSupportEmail, resetPasswordUrl } from "../email"
describe("isTemplate", () => {
  it("accepts only known template ids", () => {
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
    expect(resetPasswordUrl("https://shop.example.com", "tok", "a+b@example.com")).toBe(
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
