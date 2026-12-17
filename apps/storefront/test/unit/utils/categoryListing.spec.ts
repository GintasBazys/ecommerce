import { describe, expect, it } from "vitest"

import {
    buildFilterChips,
    DEFAULT_CATEGORY_SORT,
    EMPTY_CATEGORY_FILTERS,
    listingPagePath,
    parseCategoryListingQuery,
    toCategoryListingQuery,
    toListingFilterParams,
    withoutFilterChip
} from "~/utils/categoryListing"
import { translateEn } from "~~/test/utils/i18n"

describe("category listing query", () => {
    it("parses filters, sort and price from the URL and ignores what it does not know", () => {
        expect(
            parseCategoryListingQuery({
                sort: "price_asc",
                subcategories: "pcat_1,pcat_2",
                tags: ["tag_a", "tag_b,tag_c"],
                stock: "1",
                min_price: "10",
                max_price: "-4",
                utm_source: "newsletter"
            })
        ).toEqual({
            ...EMPTY_CATEGORY_FILTERS,
            sort: "price_asc",
            childCategoryIds: ["pcat_1", "pcat_2"],
            tagIds: ["tag_a", "tag_b", "tag_c"],
            inStockOnly: true,
            minPrice: 10
        })
    })

    it("falls back to the default sort for an unknown value", () => {
        expect(parseCategoryListingQuery({ sort: "random" }).sort).toBe(DEFAULT_CATEGORY_SORT)
    })

    it("writes only what differs from the defaults, so the plain listing keeps a clean URL", () => {
        expect(toCategoryListingQuery({ ...EMPTY_CATEGORY_FILTERS, sort: DEFAULT_CATEGORY_SORT })).toEqual({})
        expect(toCategoryListingQuery({ ...EMPTY_CATEGORY_FILTERS, sort: "title", typeIds: ["t1", "t2"], maxPrice: 50, inStockOnly: true }, 3)).toEqual({
            page: "3",
            sort: "title",
            types: "t1,t2",
            stock: "1",
            max_price: "50"
        })
    })

    it("round-trips a state through the URL", () => {
        const state = { sort: "-title", childCategoryIds: ["a"], collectionIds: ["b"], typeIds: ["c"], tagIds: ["d"], minPrice: 5, maxPrice: 9, inStockOnly: true }
        const query = toCategoryListingQuery(state) as Record<string, string>
        expect(parseCategoryListingQuery(query)).toEqual(state)
    })

    it("builds page URLs without ?page=1", () => {
        expect(listingPagePath("/category/shirts", 1)).toBe("/category/shirts")
        expect(listingPagePath("/category/shirts", 2)).toBe("/category/shirts?page=2")
    })
})

describe("category listing filters", () => {
    const filters = { ...EMPTY_CATEGORY_FILTERS, childCategoryIds: ["pcat_1", "pcat_gone"], tagIds: ["ptag_1"], minPrice: 10, inStockOnly: true }
    const facets = {
        categories: [{ id: "pcat_1", label: "Coats", count: 3 }],
        collections: [],
        types: [],
        tags: [{ id: "ptag_1", label: "Wool", count: 2 }]
    }

    it("shows one chip per applied filter, labelled from the facets", () => {
        expect(buildFilterChips(filters, facets, "EUR", translateEn)).toEqual([
            { id: "childCategoryIds-pcat_1", label: "Coats", kind: "list", filter: "childCategoryIds", value: "pcat_1" },
            { id: "childCategoryIds-pcat_gone", label: "Selected category", kind: "list", filter: "childCategoryIds", value: "pcat_gone" },
            { id: "tagIds-ptag_1", label: "Wool", kind: "list", filter: "tagIds", value: "ptag_1" },
            { id: "stock", label: "In stock", kind: "stock" },
            { id: "price", label: "Price: from €10.00", kind: "price" }
        ])
        expect(buildFilterChips(EMPTY_CATEGORY_FILTERS, facets, "EUR", translateEn)).toEqual([])
    })

    it("removes the filter a chip stands for and keeps the rest of the state", () => {
        const state = { ...filters, sort: "title", maxPrice: 50 }

        expect(withoutFilterChip(state, { id: "x", label: "Coats", kind: "list", filter: "childCategoryIds", value: "pcat_1" })).toEqual({
            ...state,
            childCategoryIds: ["pcat_gone"]
        })
        expect(withoutFilterChip(state, { id: "price", label: "", kind: "price" })).toEqual({ ...state, minPrice: null, maxPrice: null })
        expect(withoutFilterChip(state, { id: "stock", label: "", kind: "stock" })).toEqual({ ...state, inStockOnly: false })
    })

    it("sends the filters as the listing routes' query parameters", () => {
        expect(toListingFilterParams(filters, "category_ids")).toEqual({
            category_ids: "pcat_1,pcat_gone",
            collection_ids: undefined,
            type_ids: undefined,
            tag_ids: "ptag_1",
            in_stock_only: "true",
            min_price: 10,
            max_price: undefined
        })
        expect(toListingFilterParams(EMPTY_CATEGORY_FILTERS, "child_category_ids")).toHaveProperty("child_category_ids", undefined)
    })
})
