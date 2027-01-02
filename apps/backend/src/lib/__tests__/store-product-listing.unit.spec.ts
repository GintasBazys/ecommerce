import { getTotalVariantAvailability, getVariantAvailability } from "@medusajs/framework/utils"
import { wrapProductsWithTaxPrices } from "@medusajs/medusa/api/store/products/helpers"

import { listRankedProducts, listStoreProducts, StoreListingSchema } from "../store-product-listing"

jest.mock("@medusajs/framework/utils", () => ({
  ...jest.requireActual("@medusajs/framework/utils"),
  getVariantAvailability: jest.fn(),
  getTotalVariantAvailability: jest.fn(),
}))
jest.mock("@medusajs/medusa/api/store/products/helpers", () => ({ wrapProductsWithTaxPrices: jest.fn() }))

const request = (sales_channel_ids = ["sc_1"]) => ({ locale: "lt-LT", publishable_key_context: { sales_channel_ids }, pricingContext: { region_id: "reg_1", currency_code: "eur" } }) as any

describe("StoreListingSchema", () => {
  it("needs a region, caps the limit and takes no fields or order", () => {
    expect(StoreListingSchema.parse({ region_id: "reg_1" })).toEqual({ region_id: "reg_1", limit: 20, offset: 0 })
    expect(StoreListingSchema.parse({ region_id: "reg_1", limit: "1000000", offset: "3" })).toMatchObject({ limit: 48, offset: 3 })
    for (const query of [{}, { region_id: "reg_1", offset: "-1" }, { region_id: "reg_1", fields: "id" }, { region_id: "reg_1", order: "title" }]) {
      expect(StoreListingSchema.strict().safeParse(query).success).toBe(false)
    }
  })
})

describe("listStoreProducts", () => {
  beforeEach(() => jest.clearAllMocks())

  it("queries in the request's language and sets stock on managed variants only", async () => {
    const products = [{ id: "p1", variants: [{ id: "v1", manage_inventory: true }, { id: "v2", manage_inventory: false }] }]
    const query = { graph: jest.fn().mockResolvedValue({ data: products, metadata: { count: 7 } }) } as any
    jest.mocked(getVariantAvailability).mockResolvedValue({ v1: { availability: 3 }, v2: { availability: 9 } } as any)

    const result = await listStoreProducts(request(), query, {
      ids: ["p1"],
      page: { limit: 10, offset: 20 },
    })

    expect(query.graph).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { status: "published", sales_channels: { id: ["sc_1"] }, id: ["p1"] }, pagination: { skip: 20, take: 10, order: { created_at: "DESC", id: "ASC" } } }),
      { locale: "lt-LT" }
    )
    expect(getVariantAvailability).toHaveBeenCalledWith(expect.anything(), { variant_ids: ["v1", "v2"], sales_channel_id: "sc_1" })
    // The stock is read past the cache.
    await jest.mocked(getVariantAvailability).mock.calls[0][0].graph({ entity: "product_variant_inventory_items", fields: ["variant_id"] })
    expect(query.graph).toHaveBeenLastCalledWith(expect.anything(), { cache: { enable: false } })
    expect(result).toEqual({
      products: [{ id: "p1", variants: [{ id: "v1", manage_inventory: true, inventory_quantity: 3 }, { id: "v2", manage_inventory: false }] }],
      count: 7,
    })
    expect(wrapProductsWithTaxPrices).toHaveBeenCalled()
  })

  it("uses total availability when the key has no single sales channel", async () => {
    const query = { graph: jest.fn().mockResolvedValue({ data: [{ id: "p1", variants: [{ id: "v1", manage_inventory: true }] }] }) } as any
    jest.mocked(getTotalVariantAvailability).mockResolvedValue({} as any)

    const { products, count } = await listStoreProducts(request(["sc_1", "sc_2"]), query, {})

    expect(query.graph).toHaveBeenCalledWith(expect.objectContaining({ filters: { status: "published", sales_channels: { id: ["sc_1", "sc_2"] } } }), expect.anything())
    expect(getTotalVariantAvailability).toHaveBeenCalled()
    expect(products[0].variants?.[0].inventory_quantity).toBe(0)
    expect(count).toBe(1)
  })

  it("refuses a key without sales channels, as /store/products does", async () => {
    const query = { graph: jest.fn() } as any

    await expect(listStoreProducts(request([]), query, {})).rejects.toThrow("needs to have a sales channel")
    expect(query.graph).not.toHaveBeenCalled()
  })
})

describe("listRankedProducts", () => {
  it("loads one page in the ranked order and counts every ranked product", async () => {
    const query = { graph: jest.fn().mockResolvedValue({ data: [{ id: "a" }, { id: "b" }] }) } as any
    const list = (offset: number) => listRankedProducts(request(), query, { rankedIds: ["c", "b", "a"], page: { limit: 2, offset } })

    expect(await list(1)).toEqual({ products: [{ id: "b" }, { id: "a" }], count: 3 })
    expect(query.graph).toHaveBeenCalledWith(expect.objectContaining({ filters: expect.objectContaining({ id: ["b", "a"] }) }), expect.anything())

    // An id whose product is gone since it was ranked is left out.
    query.graph.mockResolvedValueOnce({ data: [{ id: "a" }] })
    expect((await list(1)).products).toEqual([{ id: "a" }])

    query.graph.mockClear()
    expect(await list(4)).toEqual({ products: [], count: 3 })
    expect(query.graph).not.toHaveBeenCalled()
  })
})
