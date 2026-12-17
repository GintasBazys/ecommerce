import InvoiceGeneratorService from "../service"

type Content = { info: { subject: string }; language: string; defaultStyle: { font: string } }

// The service without its database: one stored invoice and the default company details.
function setup() {
  const service = Object.create(InvoiceGeneratorService.prototype) as InvoiceGeneratorService
  const updateInvoices = jest.fn()
  Object.assign(service, {
    retrieveInvoice: jest.fn().mockResolvedValue({ id: "inv_1", display_id: 7, created_at: new Date("2026-12-03T10:00:00.000Z"), pdf_content: null }),
    updateInvoices,
    ensureInvoiceConfig: jest.fn().mockResolvedValue({ company_name: "Shop", company_email: "shop@example.com", company_address: "Street 1", company_phone: "", company_logo: null, notes: null }),
  })
  return { service, updateInvoices, content: () => updateInvoices.mock.calls[0][0].pdf_content as Content }
}

const order = (locale: string | null) => ({
  id: "order_1",
  display_id: 1042,
  locale,
  currency_code: "eur",
  created_at: "2026-12-01T10:00:00.000Z",
  email: "ada@example.com",
  subtotal: 139,
  shipping_total: 4.99,
  tax_total: 24.12,
  discount_total: 10,
  total: 133.99,
  credit_lines: [],
  shipping_methods: [{ name: "Kurjeris" }],
  shipping_address: { first_name: "Ada", last_name: "Lovelace", address_1: "Gedimino pr. 1", city: "Vilnius", postal_code: "01103", country_code: "lt" },
  billing_address: null,
})

const items = [{ title: "Marškiniai", product_title: "Lininiai marškiniai", variant_title: "M / Juoda", quantity: 2, unit_price: 25, total: 50 }]

// All the text drawn in a pdfmake document, in order.
function texts(node: unknown): string[] {
  if (Array.isArray(node)) {return node.flatMap(texts)}
  if (!node || typeof node !== "object") {return []}
  const record = node as Record<string, unknown>
  return [...(typeof record.text === "string" ? [record.text] : []), ...Object.entries(record).filter(([key]) => key !== "text").flatMap(([, value]) => texts(value))]
}

describe("invoice PDF", () => {
  it("is written in the language the order was placed in, with a font that has Lithuanian letters", async () => {
    const { service, content } = setup()

    const pdf = await service.generatePdf({ order: order("lt-LT"), items, invoice_id: "inv_1" } as never)

    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-")
    const document = content()
    expect(document.language).toBe("lt")
    expect(document.defaultStyle.font).toBe("Roboto")
    const words = texts(document)
    expect(words).toEqual(expect.arrayContaining(["SĄSKAITA FAKTŪRA", "Užsakytos prekės", "PVM", "Nenurodyta", "Lininiai marškiniai"]))
    expect(words).toContain("133,99 €")
    expect(words).toContain("2026-12-01")
    expect(words).not.toContain("INVOICE")
  })

  it("is in English for orders without a Lithuanian locale", async () => {
    const { service, content } = setup()

    await service.generatePdf({ order: order(null), items, invoice_id: "inv_1" } as never)

    const words = texts(content())
    expect(words).toEqual(expect.arrayContaining(["INVOICE", "Items in this order", "Tax", "€133.99"]))
  })
})
