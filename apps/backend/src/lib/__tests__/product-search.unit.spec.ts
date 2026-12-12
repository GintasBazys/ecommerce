import {
  eventIds,
  isProductDeleteEvent,
  isRowInStock,
  lowestCalculatedPrice,
  ProductSearchRow,
  toProductSearchDocument,
} from "../product-search"

const row = (overrides: Partial<ProductSearchRow> = {}): ProductSearchRow => ({
  id: "prod_1",
  title: " Linen shirt ",
  subtitle: "",
  description: "Light and airy",
  handle: "linen-shirt",
  status: "published",
  created_at: "2026-01-02T00:00:00.000Z",
  collection_id: "pcol_1",
  type_id: null,
  variants: [
    { id: "var_1", title: "S", sku: "LS-S", manage_inventory: true, allow_backorder: false },
    { id: "var_2", title: "M", sku: "LS-M", manage_inventory: true, allow_backorder: false },
    null,
  ],
  sales_channels: [{ id: "sc_1" }, null],
  categories: [{ id: "pcat_1" }],
  tags: [{ id: "ptag_1" }, { id: null }],
  ...overrides,
})

describe("toProductSearchDocument", () => {
  it("projects a product row into a search document", () => {
    const document = toProductSearchDocument(row(), new Map([["prod_1", { eur: 19.5 }]]), new Set(["var_2"]))

    expect(document).toEqual({
      id: "prod_1",
      title: "Linen shirt",
      title_sort: "linen shirt",
      subtitle: undefined,
      description: "Light and airy",
      handle: "linen-shirt",
      variant_titles: ["S", "M"],
      skus: ["LS-S", "LS-M"],
      status: "published",
      sales_channel_ids: ["sc_1"],
      category_ids: ["pcat_1"],
      scope_category_ids: ["pcat_1"],
      collection_id: "pcol_1",
      type_id: undefined,
      tag_ids: ["ptag_1"],
      in_stock: true,
      created_at: new Date("2026-01-02T00:00:00.000Z"),
      price_eur: 19.5,
    })
  })

  it("leaves the price out when the product has none in that currency", () => {
    expect(toProductSearchDocument(row(), new Map(), new Set())).not.toHaveProperty("price_eur")
  })
})

describe("isRowInStock", () => {
  it("is out of stock when no managed variant has stock", () => {
    expect(isRowInStock(row(), new Set())).toBe(false)
  })

  it("treats unmanaged and backorderable variants as in stock", () => {
    expect(isRowInStock(row({ variants: [{ id: "var_1", manage_inventory: false }] }), new Set())).toBe(true)
    expect(isRowInStock(row({ variants: [{ id: "var_1", manage_inventory: true, allow_backorder: true }] }), new Set())).toBe(true)
  })
})

describe("lowestCalculatedPrice", () => {
  it("ignores missing, zero and negative prices", () => {
    expect(
      lowestCalculatedPrice([
        { calculated_price: { calculated_amount: 0 } },
        { calculated_price: { calculated_amount: "12.5" } },
        { calculated_price: { calculated_amount: null } },
        { calculated_price: { calculated_amount: 30 } },
        null,
      ])
    ).toBe(12.5)
    expect(lowestCalculatedPrice([])).toBeUndefined()
  })
})

describe("event helpers", () => {
  it("reads single and batched IDs", () => {
    expect(eventIds({ data: { id: "prod_1" } })).toEqual(["prod_1"])
    expect(eventIds({ data: { id: ["prod_1", "", 3, "prod_2"] } })).toEqual(["prod_1", "prod_2"])
    expect(eventIds({ data: { inventory_item_id: "iitem_1" } }, "inventory_item_id")).toEqual(["iitem_1"])
    expect(eventIds({ data: null })).toEqual([])
  })

  it("only removes documents for deleted products", () => {
    expect(isProductDeleteEvent({ name: "product.deleted" })).toBe(true)
    expect(isProductDeleteEvent({ name: "product-variant.deleted" })).toBe(false)
    expect(isProductDeleteEvent({ name: "inventory-level.deleted" })).toBe(false)
  })
})
