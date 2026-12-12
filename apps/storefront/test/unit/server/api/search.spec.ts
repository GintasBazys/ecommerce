import { beforeEach, describe, expect, it, vi } from "vitest"

import { buildStoreSearchRequest, type ProductSearchInput, readTaxFactor, toIndexPriceBounds, toShownPriceStats } from "../../../../server/utils/product-search"

const { fetchMedusaJson } = vi.hoisted(() => ({ fetchMedusaJson: vi.fn() }))

vi.mock("../../../../server/utils/medusa-proxy", () => ({
    fetchMedusaJson,
    toUpstreamError: (error: unknown) => error
}))

function createError(input: { statusCode: number; statusMessage: string }) {
    return Object.assign(new Error(input.statusMessage), input)
}

const baseInput: ProductSearchInput = {
    q: "wool coat",
    scopeCategoryId: null,
    sort: "relevance",
    offset: 0,
    limit: 24,
    currencyCode: "eur",
    suggest: false,
    matchStrategy: "all",
    categoryIds: [],
    collectionIds: [],
    typeIds: [],
    tagIds: [],
    inStockOnly: false,
    minPrice: null,
    maxPrice: null
}

type SearchResult = { hits: { id: string }[]; facets?: Record<string, unknown>; metadata: { skip: number; take: number; count: number } }

// Answers the Medusa calls the route makes: the region, the search, the product hydration and the facet labels.
function mockMedusa(searchResults: SearchResult[], products: { id: string }[]) {
    const results = [...searchResults]
    fetchMedusaJson.mockImplementation(async (_event: unknown, path: string) => {
        if (path.startsWith("/store/regions/")) {return { region: { currency_code: "eur" } }}
        if (path === "/store/search") {return { results: [results.shift()] }}
        if (path.startsWith("/store/products?")) {return { products }}
        if (path.startsWith("/store/product-categories?")) {return { product_categories: [{ id: "pcat_coats", name: "Coats" }] }}
        if (path.startsWith("/store/collections?")) {return { collections: [] }}
        if (path.startsWith("/store/product-types?")) {return { product_types: [] }}
        if (path.startsWith("/store/product-tags?")) {return { product_tags: [{ id: "ptag_wool", value: "Wool" }] }}
        throw new Error(`Unexpected Medusa call ${path}`)
    })
}

function searchBodies() {
    return fetchMedusaJson.mock.calls
        .filter(([, path]) => path === "/store/search")
        .map(([, , options]) => JSON.parse((options as { body: string }).body) as ReturnType<typeof buildStoreSearchRequest>)
}

describe("buildStoreSearchRequest", () => {
    it("maps filters, sort and paging to the product index", () => {
        const request = buildStoreSearchRequest({
            ...baseInput,
            sort: "price_desc",
            offset: 24,
            categoryIds: ["pcat_1"],
            collectionIds: ["pcol_1"],
            typeIds: ["ptyp_1"],
            tagIds: ["ptag_1", "ptag_2"],
            inStockOnly: true,
            minPrice: 10,
            maxPrice: 50
        })

        expect(request.filters).toEqual({
            q: "wool coat",
            category_ids: { $overlaps: ["pcat_1"] },
            collection_id: { $in: ["pcol_1"] },
            type_id: { $in: ["ptyp_1"] },
            tag_ids: { $overlaps: ["ptag_1", "ptag_2"] },
            in_stock: true,
            price_eur: { $gte: 10, $lte: 50 }
        })
        expect(request.pagination).toEqual({ skip: 24, take: 24, order: { price_eur: "DESC" } })
        expect(request.search_options).toMatchObject({ match_strategy: "all", typo_tolerance: true, count: "exact", disjunctive_facets: true })
    })

    it("ignores price filters and price sort for a currency the index has no prices in", () => {
        const request = buildStoreSearchRequest({ ...baseInput, currencyCode: "usd", sort: "price_asc", minPrice: 10 })

        expect(request.filters).toEqual({ q: "wool coat" })
        expect(request.pagination).not.toHaveProperty("order")
    })

    it("asks for prefix matches and no facets for suggestions", () => {
        const request = buildStoreSearchRequest({ ...baseInput, suggest: true, sort: "newest" })

        expect(request.search_options).toEqual({ match_strategy: "last", typo_tolerance: true, count: "exact" })
        expect(request.pagination.order).toEqual({ created_at: "DESC" })
    })
})

describe("tax conversion", () => {
    const taxed = (withTax: number, withoutTax: number, inclusive = false) => ({
        variants: [{ calculated_price: { calculated_amount_with_tax: withTax, calculated_amount_without_tax: withoutTax, is_calculated_price_tax_inclusive: inclusive } }]
    })

    it("reads the ratio between shown and pre-tax prices", () => {
        expect(readTaxFactor([{ variants: [] }, taxed(121, 100)])).toBeCloseTo(1.21)
        expect(readTaxFactor([taxed(100, 100, true)])).toBe(1)
        expect(readTaxFactor([{ variants: [{ calculated_price: null }] }])).toBeNull()
    })

    it("converts shown bounds to index amounts and the index span back", () => {
        const bounds = toIndexPriceBounds(121, 242, 1.21)
        expect(bounds.minPrice).toBeCloseTo(99.99)
        expect(bounds.maxPrice).toBeCloseTo(200.01)
        expect(toShownPriceStats({ min: 1, max: 900 }, 1.21)).toEqual({ min: 1, max: 1089 })
    })
})

describe("POST /api/search", () => {
    beforeEach(() => {
        fetchMedusaJson.mockReset()
        vi.stubGlobal("createError", createError)
        vi.stubGlobal("defineEventHandler", <T>(handler: T) => handler)
        vi.stubGlobal("setHeader", vi.fn())
        vi.stubGlobal("readBody", async () => ({ q: "  wool coat " }))
        vi.stubGlobal("getQuery", () => ({ region_id: "reg_eu", country_code: "lt", sort: "newest", offset: "24", limit: "500", tag_ids: "ptag_wool" }))
    })

    it("returns hydrated products in ranked order with labelled facets and the price span", async () => {
        mockMedusa(
            [
                {
                    hits: [{ id: "prod_b" }, { id: "prod_a" }, { id: "prod_gone" }],
                    facets: {
                        category_ids: { type: "value", values: [{ value: "pcat_coats", count: 2 }] },
                        tag_ids: { type: "value", values: [{ value: "ptag_wool", count: 3 }, { value: "ptag_unknown", count: 1 }] },
                        price_eur: { type: "stats", min: 9.5, max: 120.2, count: 3 }
                    },
                    metadata: { skip: 24, take: 48, count: 27 }
                }
            ],
            [{ id: "prod_a" }, { id: "prod_b" }]
        )
        const handler = (await import("../../../../server/api/search")).default

        const result = await handler({} as never)

        expect(result.products.map((product) => product.id)).toEqual(["prod_b", "prod_a"])
        expect(result).toMatchObject({
            count: 27,
            offset: 24,
            limit: 48,
            facets: { categories: [{ id: "pcat_coats", label: "Coats", count: 2 }], collections: [], types: [], tags: [{ id: "ptag_wool", label: "Wool", count: 3 }] },
            priceRange: { min: 9, max: 121, currencyCode: "eur" }
        })

        const [body] = searchBodies()
        expect(body).toMatchObject({
            entity: "product",
            filters: { q: "wool coat", tag_ids: { $overlaps: ["ptag_wool"] } },
            pagination: { skip: 24, take: 48, order: { created_at: "DESC" } }
        })

        const productsPath = fetchMedusaJson.mock.calls.map(([, path]) => path as string).find((path) => path.startsWith("/store/products?"))!
        const params = new URL(productsPath, "https://medusa.example").searchParams
        expect(params.getAll("id[]")).toEqual(["prod_b", "prod_a", "prod_gone"])
        expect(params.get("region_id")).toBe("reg_eu")
        expect(params.get("country_code")).toBe("lt")
    })

    it("filters and reports prices with the shopper's tax", async () => {
        vi.stubGlobal("getQuery", () => ({ region_id: "reg_tax", country_code: "de", min_price: "121" }))
        const taxedProduct = { id: "prod_a", variants: [{ calculated_price: { calculated_amount_with_tax: 121, calculated_amount_without_tax: 100 } }] }
        mockMedusa(
            [{ hits: [{ id: "prod_a" }], facets: { price_eur: { type: "stats", min: 100, max: 900, count: 1 } }, metadata: { skip: 0, take: 24, count: 1 } }],
            [taxedProduct]
        )
        const handler = (await import("../../../../server/api/search")).default

        const result = await handler({} as never)

        expect(searchBodies()[0]!.filters.price_eur).toEqual({ $gte: expect.closeTo(99.99, 5) })
        expect(result.priceRange).toEqual({ min: 121, max: 1089, currencyCode: "eur" })
    })

    it("falls back to matching any word when no product matches them all", async () => {
        const empty = { hits: [], metadata: { skip: 0, take: 24, count: 0 } }
        mockMedusa([empty, { hits: [{ id: "prod_a" }], metadata: { skip: 0, take: 24, count: 1 } }], [{ id: "prod_a" }])
        const handler = (await import("../../../../server/api/search")).default

        const result = await handler({} as never)

        expect(searchBodies().map((body) => body.search_options.match_strategy)).toEqual(["all", "any"])
        expect(result.count).toBe(1)
    })

    it("rejects an empty search term before contacting Medusa", async () => {
        vi.stubGlobal("readBody", async () => ({ q: "   " }))
        const handler = (await import("../../../../server/api/search")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })
})
