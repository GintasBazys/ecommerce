import PdfPrinter from "pdfmake/js/Printer"
import InvoiceGeneratorService from "../service"

type Content = { info: { subject: string }; language: string; defaultStyle: { font: string } }

// A 1x1 PNG.
const LOGO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="

// The service without its database: one stored invoice and the default company details.
function setup() {
  const service = Object.create(InvoiceGeneratorService.prototype) as InvoiceGeneratorService
  const row = { id: "inv_1", display_id: 7, created_at: new Date("2026-12-03T10:00:00.000Z"), pdf_content: null as Content | null }
  Object.assign(service, {
    retrieveInvoice: jest.fn(async () => ({ ...row })),
    // As the SQL does: JSON, and only when there is no content yet.
    storeContentOnce: jest.fn(async (_id: string, content: unknown) => {
      row.pdf_content ??= JSON.parse(JSON.stringify(content))
    }),
    ensureInvoiceConfig: jest.fn().mockResolvedValue({ company_name: "Shop", company_email: "shop@example.com", company_address: "Street 1", company_phone: "", company_logo: null, notes: null }),
  })
  const issue = (input: Record<string, unknown>) => service.issueInvoice("inv_1", input as never)
  return { service, issue, content: () => row.pdf_content! }
}

// Two shirts at 25 before 21% VAT, 10 of them discounted, and 4.99 shipping.
const order = (locale: string | null, overrides: Record<string, unknown> = {}) => ({
  id: "order_1",
  display_id: 1042,
  locale,
  currency_code: "eur",
  created_at: "2026-12-01T10:00:00.000Z",
  email: "ada@example.com",
  item_subtotal: 50,
  shipping_subtotal: 4.99,
  discount_subtotal: 10,
  tax_total: 9.45,
  total: 54.44,
  credit_lines: [],
  shipping_methods: [{ name: "Kurjeris" }],
  shipping_address: { first_name: "Ada", last_name: "Lovelace", address_1: "Gedimino pr. 1", city: "Vilnius", postal_code: "01103", country_code: "lt" },
  billing_address: null,
  ...overrides,
})

const items = [{ title: "Marškiniai", product_title: "Lininiai marškiniai", variant_title: "M / Juoda", quantity: 2, unit_price: 25, subtotal: 50, total: 48.4 }]

// All the text drawn in a pdfmake document, in order.
function texts(node: unknown): string[] {
  if (Array.isArray(node)) {return node.flatMap(texts)}
  if (!node || typeof node !== "object") {return []}
  const record = node as Record<string, unknown>
  return [...(typeof record.text === "string" ? [record.text] : []), ...Object.entries(record).filter(([key]) => key !== "text").flatMap(([, value]) => texts(value))]
}

// The rows of the totals table, as [label, amount in cents].
function totalRows(document: unknown): [string, number][] {
  const find = (node: unknown): { table: { body: { text: string }[][] } } | undefined => {
    if (!node || typeof node !== "object") {return undefined}
    if ((node as { layout?: string }).layout === "totalsLayout") {return node as never}
    return Object.values(node).map(find).find(Boolean)
  }
  return find(document)!.table.body.map(([label, value]) => [label.text, Math.round(Number(value.text.replace(/[^\d.-]/g, "")) * 100)])
}

describe("invoice PDF", () => {
  it("is written in the language the order was placed in, with a font that has Lithuanian letters", async () => {
    const { service, issue, content } = setup()

    const pdf = await service.printInvoice(await issue({ order: order("lt-LT"), items }))

    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-")
    const document = content()
    expect(document.language).toBe("lt")
    expect(document.defaultStyle.font).toBe("Roboto")
    const words = texts(document)
    expect(words).toEqual(expect.arrayContaining(["SĄSKAITA FAKTŪRA", "Užsakytos prekės", "PVM", "Nenurodyta", "Lininiai marškiniai"]))
    expect(words).toContain("54,44 €")
    expect(words).toContain("2026-12-01")
    expect(words).not.toContain("INVOICE")
  })

  it("is in English for orders without a Lithuanian locale", async () => {
    const { issue, content } = setup()

    await issue({ order: order(null), items })

    const words = texts(content())
    expect(words).toEqual(expect.arrayContaining(["INVOICE", "Items in this order", "Tax", "€54.44"]))
  })

  it("lists amounts before tax, so the rows add up to the total", async () => {
    const { issue, content } = setup()

    await issue({ order: order(null), items })

    const rows = totalRows(content())
    expect(rows).toEqual([
      ["Subtotal", 5000],
      ["Shipping", 499],
      ["Discount", -1000],
      ["Tax", 945],
      ["Total", 5444],
    ])
    expect(rows.slice(0, -1).reduce((sum, [, amount]) => sum + amount, 0)).toBe(rows[rows.length - 1][1])
    // The line is also before tax and discounts, as its unit price is.
    expect(texts(content())).toEqual(expect.arrayContaining(["€25.00", "€50.00"]))
  })

  it("takes off gift cards and store credit, still adding up", async () => {
    const { issue, content } = setup()

    await issue({ order: order(null, { total: 24.44, credit_lines: [{ reference: "gift-card", amount: 20 }, { reference: "store-credit", amount: 10 }] }), items })

    const rows = totalRows(content())
    expect(rows.map(([label]) => label)).toEqual(["Subtotal", "Shipping", "Discount", "Tax", "Gift cards", "Store credit", "Total"])
    expect(rows.slice(0, -1).reduce((sum, [, amount]) => sum + amount, 0)).toBe(rows[rows.length - 1][1])
  })

  it("never changes once issued, and prints the same file every time", async () => {
    const { service, issue, content } = setup()

    const first = await service.printInvoice(await issue({ order: order(null), items }))
    const issued = structuredClone(content())
    const second = await service.printInvoice(await issue({ order: order(null, { total: 1 }), items: [] }))

    expect(content()).toEqual(issued)
    expect(second.equals(first)).toBe(true)
  })

  it("dates the invoice in the shop's time zone", async () => {
    const { issue, content } = setup()

    await issue({ order: order("lt-LT", { created_at: "2026-12-31T22:30:00.000Z" }), items })

    expect(texts(content())).toContain("2027-01-01")
  })

  it("prints the logo, and leaves out one the PDF library can't draw", async () => {
    const withLogo = setup()
    await withLogo.issue({ order: order(null), items, logo: LOGO })
    expect(JSON.stringify(withLogo.content())).toContain(LOGO)

    const broken = setup()
    const invoice = await broken.issue({ order: order(null), items, logo: "data:image/webp;base64,UklGRg==" })
    expect(JSON.stringify(broken.content())).not.toContain("image/webp")
    expect((await broken.service.printInvoice(invoice)).subarray(0, 5).toString()).toBe("%PDF-")
  })

  it("draws the shop's table styles, with the total highlighted however many rows there are", async () => {
    const { service, issue } = setup()
    const createPdf = jest.spyOn(PdfPrinter.prototype, "createPdfKitDocument")

    await service.printInvoice(await issue({ order: order(null), items }))

    const { tableLayouts } = createPdf.mock.lastCall![1] as { tableLayouts: Record<string, { fillColor: (row: number, node?: unknown) => string | null }> }
    expect(Object.keys(tableLayouts)).toEqual(["summaryLayout", "panelLayout", "itemsLayout", "totalsLayout"])
    for (const length of [5, 7]) {
      const node = { table: { body: Array.from({ length }) } }
      const colors = Array.from({ length }, (_, row) => tableLayouts.totalsLayout.fillColor(row, node))
      expect(colors.indexOf("#f1f4f8")).toBe(length - 1)
    }
    createPdf.mockRestore()
  })
})
