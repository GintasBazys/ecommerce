import { getTotalVariantAvailability, getVariantAvailability } from "@medusajs/framework/utils"
import { wrapProductsWithTaxPrices } from "@medusajs/medusa/api/store/products/helpers"

import { listingOrder, listingPage, listRankedProducts, listStoreProducts, regionPriceContext } from "../store-product-listing"

jest.mock("@medusajs/framework/utils", () => ({
  ...jest.requireActual("@medusajs/framework/utils"),
  getVariantAvailability: jest.fn(),
  getTotalVariantAvailability: jest.fn(),
}))
jest.mock("@medusajs/medusa/api/store/products/helpers", () => ({ wrapProductsWithTaxPrices: jest.fn() }))

const request = (sales_channel_ids = ["sc_1"]) => ({ locale: "lt-LT", publishable_key_context: { sales_channel_ids } }) as any

describe("listingPage", () => {
  it("uses the defaults for missing, negative or non-numeric values", () => {
    expect(listingPage({}, { defaultLimit: 20 })).toEqual({ limit: 20, offset: 0 })
    expect(listingPage({ limit: "-1", offset: "abc" }, { defaultLimit: 20 })).toEqual({ limit: 20, offset: 0 })
  })

  it("rounds down and caps the limit", () => {
    expect(listingPage({ limit: "12.7", offset: 3.2 }, { defaultLimit: 20 })).toEqual({ limit: 12, offset: 3 })
    expect(listingPage({ limit: 1000000 }, { defaultLimit: 20 })).toEqual({ limit: 48, offset: 0 })
  })
})

describe("listingOrder", () => {
  it("accepts only the listed orders, newest first otherwise", () => {
    expect(listingOrder("title")).toEqual({ title: "ASC", id: "ASC" })
    for (const value of [undefined, "metadata", "toString", ["title"]]) {
      expect(listingOrder(value)).toEqual({ created_at: "DESC", id: "ASC" })
    }
  })
})

describe("regionPriceContext", () => {
  const queryWith = (region: object | undefined) => ({ graph: jest.fn().mockResolvedValue({ data: region ? [region] : [] }) }) as any

  it("returns null for an unknown region", async () => {
    expect(await regionPriceContext(request(), queryWith(undefined), { region_id: "reg_x" })).toBeNull()
  })

  it("sets the tax context only for automatic taxes with a country", async () => {
    const req = request()
    await regionPriceContext(req, queryWith({ currency_code: "eur", automatic_taxes: true }), { region_id: "reg_1", country_code: "lt" })
    expect(req.taxContext.taxLineContext.address).toEqual({ country_code: "lt" })

    const withoutCountry = request()
    await regionPriceContext(withoutCountry, queryWith({ currency_code: "eur", automatic_taxes: true }), { region_id: "reg_1" })
    expect(withoutCountry.taxContext).toBeUndefined()
  })

  it("adds the customer's groups only when someone is signed in", async () => {
    const graph = jest.fn(async ({ entity }) => ({ data: entity === "region" ? [{ currency_code: "eur" }] : [{ id: "cusgroup_1" }] }))

    const guest = await regionPriceContext(request(), { graph } as any, { region_id: "reg_1" })
    expect(guest?.variants.calculated_price).not.toHaveProperty("customer")
    expect(graph).toHaveBeenCalledTimes(1)

    const customer = await regionPriceContext({ ...request(), auth_context: { actor_id: "cus_1" } }, { graph } as any, { region_id: "reg_1" })
    expect(customer?.variants.calculated_price).toMatchObject({ customer: { groups: [{ id: "cusgroup_1" }] } })
    expect(graph).toHaveBeenLastCalledWith(expect.objectContaining({ entity: "customer_group", filters: { customers: { id: "cus_1" } } }))
  })
})

describe("listStoreProducts", () => {
  beforeEach(() => jest.clearAllMocks())

  it("queries in the request's language and sets stock on managed variants only", async () => {
    const products = [{ id: "p1", variants: [{ id: "v1", manage_inventory: true }, { id: "v2", manage_inventory: false }] }]
    const query = { graph: jest.fn().mockResolvedValue({ data: products, metadata: { count: 7 } }) } as any
    jest.mocked(getVariantAvailability).mockResolvedValue({ v1: { availability: 3 }, v2: { availability: 9 } } as any)

    const result = await listStoreProducts(request(), query, {
      context: {} as any,
      ids: ["p1"],
      page: { limit: 10, offset: 20, order: { title: "ASC" } },
    })

    expect(query.graph).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { status: "published", sales_channels: { id: ["sc_1"] }, id: ["p1"] }, pagination: { skip: 20, take: 10, order: { title: "ASC" } } }),
      { locale: "lt-LT" }
    )
    expect(getVariantAvailability).toHaveBeenCalledWith(query, { variant_ids: ["v1", "v2"], sales_channel_id: "sc_1" })
    expect(result).toEqual({
      products: [{ id: "p1", variants: [{ id: "v1", manage_inventory: true, inventory_quantity: 3 }, { id: "v2", manage_inventory: false }] }],
      count: 7,
    })
    expect(wrapProductsWithTaxPrices).toHaveBeenCalled()
  })

  it("uses total availability when the key has no single sales channel", async () => {
    const query = { graph: jest.fn().mockResolvedValue({ data: [{ id: "p1", variants: [{ id: "v1", manage_inventory: true }] }] }) } as any
    jest.mocked(getTotalVariantAvailability).mockResolvedValue({} as any)

    const { products, count } = await listStoreProducts(request(["sc_1", "sc_2"]), query, { context: {} as any })

    expect(query.graph).toHaveBeenCalledWith(expect.objectContaining({ filters: { status: "published", sales_channels: { id: ["sc_1", "sc_2"] } } }), expect.anything())
    expect(getTotalVariantAvailability).toHaveBeenCalled()
    expect(products[0].variants?.[0].inventory_quantity).toBe(0)
    expect(count).toBe(1)
  })

  it("refuses a key without sales channels, as /store/products does", async () => {
    const query = { graph: jest.fn() } as any

    await expect(listStoreProducts(request([]), query, { context: {} as any })).rejects.toThrow("needs to have a sales channel")
    expect(query.graph).not.toHaveBeenCalled()
  })
})

describe("listRankedProducts", () => {
  it("loads one page in the ranked order and counts every ranked product", async () => {
    const query = { graph: jest.fn().mockResolvedValue({ data: [{ id: "a" }, { id: "b" }] }) } as any
    const list = (offset: number) => listRankedProducts(request(), query, { context: {} as any, rankedIds: ["c", "b", "a"], page: { limit: 2, offset } })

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
