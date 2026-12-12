import { describe, expect, it } from "vitest"

import { buildStoreSearchRequest, type ProductSearchInput, readTaxFactor, toIndexPriceBounds, toShownPriceStats } from "../../../../server/utils/product-search"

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

    it("orders by the index field each sort names, and leaves relevance to the engine", () => {
        const orderFor = (sort: ProductSearchInput["sort"]) => buildStoreSearchRequest({ ...baseInput, sort }).pagination.order

        expect(orderFor("relevance")).toBeUndefined()
        expect(orderFor("oldest")).toEqual({ created_at: "ASC" })
        expect(orderFor("title_desc")).toEqual({ title_sort: "DESC" })
        expect(orderFor("price_asc")).toEqual({ price_eur: "ASC" })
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
