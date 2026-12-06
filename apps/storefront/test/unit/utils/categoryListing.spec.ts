import { describe, expect, it } from "vitest"

import {
    DEFAULT_CATEGORY_SORT,
    EMPTY_CATEGORY_FILTERS,
    listingPagePath,
    parseCategoryListingQuery,
    toCategoryListingQuery
} from "~/utils/categoryListing"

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
