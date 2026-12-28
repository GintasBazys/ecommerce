import { existsSync, readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import { type Template, Templates } from "../email"
import * as preview from "../../modules/resend/preview-data"
import ResendNotificationProviderService from "../../modules/resend/service"
import { emails, renderEmail, type TemplateProps } from "../../modules/resend/templates"

// Renders every Resend template (src/modules/resend/emails) with its PreviewProps, and checks the
// provider sends what they render.

const mockSend = jest.fn()
jest.mock("resend", () => ({ Resend: jest.fn().mockImplementation(() => ({ emails: { send: mockSend } })) }))

const originalEnv = process.env

beforeEach(() => {
  process.env = { ...originalEnv, STOREFRONT_URL: "https://shop.example.com", SUPPORT_EMAIL: "help@example.com" }
  mockSend.mockReset()
})

afterAll(() => {
  process.env = originalEnv
})

describe("email templates", () => {
  it.each(Object.values(Templates))("renders %s with a subject, HTML and plain text", async (template) => {
    const email = await renderEmail(template, emails[template].default.PreviewProps)

    expect(email.subject).toBeTruthy()
    expect(email.html).toContain("<!DOCTYPE html")
    // Shared layout: support address and footer links on the configured storefront.
    expect(email.html).toContain("mailto:help@example.com")
    expect(email.html).toContain('href="https://shop.example.com/privacy"')
    expect(email.html).not.toContain("medusa-commerce.de")
    expect(email.html).not.toContain("localhost")
    // Every image needs alt text.
    expect(email.html).not.toMatch(/<img(?![^>]*\balt="[^"]+")[^>]*>/)
    expect(email.text).toContain("Questions?")
    expect(email.text).not.toContain("<")
  })

  it.each(Object.values(Templates))("renders %s in Lithuanian with Lithuanian links", async (template) => {
    const data = { ...emails[template].default.PreviewProps, locale: "lt" as const }
    const email = await renderEmail(template, data as never)

    expect(email.html).toContain('lang="lt"')
    expect(email.html).toContain('href="https://shop.example.com/lt/privatumo-politika"')
    expect(email.text).toContain("Turite klausimų?")
    expect(email.text).not.toContain("Questions?")
    expect(email.subject).not.toBe((await renderEmail(template, emails[template].default.PreviewProps)).subject)
  })

  it("writes Lithuanian subjects, prices and dates", async () => {
    const placed = await renderEmail(Templates.ORDER_PLACED, { ...preview.previewOrderPlaced, locale: "lt" })
    expect(placed.subject).toBe("Užsakymas #1042 patvirtintas")
    expect(placed.text).toMatch(/Iš viso\s+\d+,\d{2}\u00a0€/)
    expect(placed.text).toContain("m. ")
    expect(placed.html).toContain('href="https://shop.example.com/lt/uzsakymo-busena/')

    const label = await renderEmail(Templates.RETURN_LABEL, { ...preview.previewReturn, locale: "lt" })
    expect(label.text).toContain("Kiekis:")
  })

  it("names the order number in the order emails' subjects", async () => {
    const subject = async <T extends Template>(template: T, data: TemplateProps<T>) => (await renderEmail(template, data)).subject
    expect(await subject(Templates.ORDER_PLACED, preview.previewOrderPlaced)).toBe("Order #1042 confirmed")
    expect(await subject(Templates.ORDER_FULFILLED, preview.previewFulfillment)).toBe("Your order #1042 is being prepared")
    expect(await subject(Templates.ORDER_SHIPPED, preview.previewFulfillment)).toBe("Your order #1042 has shipped")
    expect(await subject(Templates.ORDER_DELIVERED, preview.previewFulfillment)).toBe("Your order #1042 has been delivered")
    expect(await subject(Templates.ORDER_CANCELED, preview.previewOrderCanceled)).toBe("Your order #1042 has been cancelled")
    expect(await subject(Templates.RETURN_REQUESTED, preview.previewReturn)).toBe("We've received your return request (order #1042)")
    expect(await subject(Templates.RETURN_RECEIVED, preview.previewReturn)).toBe("Your return has arrived (order #1042)")
    expect(await subject(Templates.RETURN_LABEL, preview.previewReturn)).toBe("Your return label is ready (order #1042)")
    expect(await subject(Templates.RETURN_DECLINED, preview.previewReturn)).toBe("About your return request (order #1042)")
    expect(await subject(Templates.ORDER_REFUNDED, preview.previewRefund)).toBe("Your refund for order #1042 is on its way")
    expect(await subject(Templates.GIFT_CARD, preview.previewGiftCard)).toBe("Your 2 Medusa Commerce gift cards")
    expect(await subject(Templates.GIFT_CARD, { ...preview.previewGiftCard, gift_cards: preview.previewGiftCard.gift_cards.slice(0, 1) })).toBe(
      "Your €50.00 Medusa Commerce gift card"
    )
    expect(await subject(Templates.PASSWORD_RESET, preview.previewPasswordReset)).toBe("Reset your Medusa Commerce password")
    expect(await subject(Templates.CUSTOMER_WELCOME, preview.previewCustomerWelcome)).toBe("Welcome to Medusa Commerce")
    expect(await subject(Templates.BACK_IN_STOCK, { ...preview.previewBackInStock, product_title: "Linen Pants" })).toBe(
      "Linen Pants is back in stock"
    )
  })

  it("describes each returned item: what was asked for, then what arrived", async () => {
    const item = preview.previewReturn.return.items[0]
    const requested = { ...preview.previewReturn, return: { ...preview.previewReturn.return, items: [{ ...item, quantity: 2, reason: null }] } }
    const received = { ...preview.previewReturn, return: { ...preview.previewReturn.return, items: [{ ...item, quantity: 2, received_quantity: 2, damaged_quantity: 1 }] } }

    expect((await renderEmail(Templates.RETURN_LABEL, preview.previewReturn)).text).toContain(`Qty ${item.quantity} • Wrong size or fit`)
    expect((await renderEmail(Templates.RETURN_REQUESTED, requested)).text).toMatch(/Qty 2(?! •)/)
    expect((await renderEmail(Templates.RETURN_RECEIVED, received)).text).toContain("Received 2 of 2 • 1 arrived damaged")
  })

  it("shows tracking, the shipment's items and a link to the order tracker in the shipped email", async () => {
    const { html, text } = await renderEmail(Templates.ORDER_SHIPPED, preview.previewFulfillment)

    expect(text).toContain("JJD000390007827")
    expect(html).toContain('href="https://tracking.example.com/JJD000390007827"')
    expect(html).toContain('href="https://shop.example.com/order-status/order_01JTEST"')
    expect(text).toContain("Medusa T-Shirt")
    expect(text).toContain("1 more item ships separately")
  })

  it("links each delivered item to its reviews and the returns page", async () => {
    const { html } = await renderEmail(Templates.ORDER_DELIVERED, preview.previewFulfillment)

    expect(html).toContain('href="https://shop.example.com/product/t-shirt#reviews"')
    expect(html).toContain('href="https://shop.example.com/returns"')
  })

  it("says the invoice is attached only when it is", async () => {
    expect((await renderEmail(Templates.ORDER_PLACED, preview.previewOrderPlaced)).text).toContain("Your invoice is attached")

    const { text } = await renderEmail(Templates.ORDER_PLACED, { ...preview.previewOrderPlaced, invoice_attached: false })
    expect(text).not.toContain("Your invoice is attached")
    expect(text).toContain("We couldn't attach your invoice")
  })

  it("tells the customer of a cancelled order what was refunded, below the original total", async () => {
    const { text } = await renderEmail(Templates.ORDER_CANCELED, preview.previewOrderCanceled)
    expect(text).toContain("We've refunded €133.99")
    expect(text).toMatch(/Total\s+€133\.99\s+Refunded\s+−€133\.99/)

    const unpaid = { ...preview.previewOrderCanceled, refunded_total: 0 }
    const { text: unpaidText } = await renderEmail(Templates.ORDER_CANCELED, unpaid)
    expect(unpaidText).toContain("No money was taken")
    expect(unpaidText).not.toContain("Refunded")
    expect(unpaidText).not.toContain("store credit")

    const { text: owedText } = await renderEmail(Templates.ORDER_CANCELED, { ...unpaid, refund_due: 133.99 })
    expect(owedText).toContain("We still have to refund you €133.99")
    expect(owedText).not.toContain("No money was taken")

    const { text: creditText } = await renderEmail(Templates.ORDER_CANCELED, { ...unpaid, returned_credit: 50 })
    expect(creditText).toContain("We've put €50.00 back on the gift card or store credit you used")
  })

  it("uses the storefront delivery and returns wording in the confirmation", async () => {
    const { text } = await renderEmail(Templates.ORDER_PLACED, preview.previewOrderPlaced)

    expect(text).toContain("Standard delivery in 5–7 business days")
    expect(text).toContain("30-day returns")
    expect(text).toContain("€133.99")
  })

  // The React Email preview (dev:email) bundles each email without Medusa's database drivers, so
  // nothing an email imports (following relative imports all the way down) may import Medusa.
  it("keeps Medusa packages out of everything the emails import", () => {
    const emailsDir = path.join(__dirname, "../../modules/resend/emails")
    const seen = new Set<string>()
    const visit = (file: string) => {
      if (seen.has(file)) return
      seen.add(file)
      const source = readFileSync(file, "utf8")
      for (const [statement, specifier] of source.matchAll(/^(?:import|export)\s+(?!type\s)[^;]*?from\s+"([^"]+)"/gm)) {
        expect(`${path.relative(emailsDir, file)}: ${specifier}`).not.toMatch(/: @medusajs\//)
        if (specifier.startsWith(".")) {
          const base = path.resolve(path.dirname(file), specifier)
          const resolved = [".ts", ".tsx", "/index.ts"].map((ext) => base + ext).find((candidate) => existsSync(candidate))
          expect(resolved ? statement : `${statement} (unresolved)`).toBe(statement)
          if (resolved) visit(resolved)
        }
      }
    }
    for (const file of readdirSync(emailsDir)) visit(path.join(emailsDir, file))
    expect(seen.size).toBeGreaterThan(readdirSync(emailsDir).length)
  })
})

describe("Resend provider", () => {
  const logger = { warn: jest.fn() }
  const reset = { to: "ada@example.com", channel: "email", template: Templates.PASSWORD_RESET, data: preview.previewPasswordReset }
  const refusal = (statusCode: number | null, name: string) => ({ data: null, error: { statusCode, name, message: "Refused" } })
  const provider = (options: Record<string, unknown> = {}) =>
    new ResendNotificationProviderService({ logger } as never, { api_key: "re_test", from: "shop@example.com", ...options })

  it("sends the rendered subject, HTML and plain text with the reply-to address", async () => {
    mockSend.mockResolvedValue({ data: { id: "email_1" }, error: null })

    const result = await provider({ reply_to: "help@example.com" }).send({
      to: "ada@example.com",
      channel: "email",
      template: Templates.ORDER_SHIPPED,
      data: preview.previewFulfillment,
    } as never)

    expect(result).toEqual({ id: "email_1" })
    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "shop@example.com",
        to: ["ada@example.com"],
        replyTo: "help@example.com",
        subject: "Your order #1042 has shipped",
        html: expect.stringContaining("JJD000390007827"),
        text: expect.stringContaining("JJD000390007827"),
      }),
      { idempotencyKey: expect.any(String) }
    )
  })

  it("passes the notification's idempotency key on", async () => {
    mockSend.mockResolvedValue({ data: { id: "email_1" }, error: null })

    await provider().send({ ...reset, idempotency_key: "password-reset:hash" } as never)

    expect(mockSend.mock.calls[0][1]).toEqual({ idempotencyKey: "password-reset:hash" })
  })

  it.each([
    [422, "validation_error"],
    [429, "daily_quota_exceeded"],
    [409, "invalid_idempotent_request"],
  ])("fails when Resend refuses the email (%s %s), so Medusa doesn't record it as sent", async (status, name) => {
    mockSend.mockResolvedValue(refusal(status, name))

    await expect(provider().send(reset as never)).rejects.toThrow(name)
    expect(mockSend).toHaveBeenCalledTimes(1)
  })

  it("fails when Resend answers without an email id", async () => {
    mockSend.mockResolvedValue({ data: null, error: null })
    await expect(provider().send(reset as never)).rejects.toThrow("no email id")
  })

  describe("after an error that passes on its own", () => {
    beforeEach(() => jest.useFakeTimers())
    afterEach(() => jest.useRealTimers())

    it("tries again with the same email and key", async () => {
      mockSend
        .mockResolvedValueOnce(refusal(429, "rate_limit_exceeded"))
        .mockResolvedValueOnce(refusal(null, "application_error"))
        .mockResolvedValueOnce({ data: { id: "email_1" }, error: null })

      const sent = provider().send(reset as never)
      await jest.advanceTimersByTimeAsync(3000)

      await expect(sent).resolves.toEqual({ id: "email_1" })
      expect(mockSend).toHaveBeenCalledTimes(3)
      expect(mockSend.mock.calls[2]).toEqual(mockSend.mock.calls[0])
    })

    it("gives up after a few attempts", async () => {
      mockSend.mockResolvedValue(refusal(503, "application_error"))

      const sent = expect(provider().send(reset as never)).rejects.toThrow("application_error")
      await jest.advanceTimersByTimeAsync(7000)

      await sent
      expect(mockSend).toHaveBeenCalledTimes(4)
    })
  })

  it("says whether a back-in-stock email was definitely refused", async () => {
    const send = () => provider().sendRestock("ada@example.com", preview.previewBackInStock, "restock/1")

    mockSend.mockResolvedValue(refusal(422, "validation_error"))
    await expect(send()).rejects.toMatchObject({ refused: true })
    for (const unknown of [refusal(500, "application_error"), refusal(null, "application_error"), refusal(409, "concurrent_idempotent_requests")]) {
      mockSend.mockResolvedValue(unknown)
      await expect(send()).rejects.toMatchObject({ refused: false })
    }
  })

  it("fails for an unknown template instead of sending", async () => {
    await expect(
      provider().send({ to: "ada@example.com", channel: "email", template: "new-email", data: {} } as never)
    ).rejects.toThrow('Unknown email template "new-email"')
    expect(mockSend).not.toHaveBeenCalled()
  })
})
