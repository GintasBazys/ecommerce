import { describe, expect, it } from "vitest"

import { DEFAULT_SEARCH_SORT, parseSearchListingQuery, toSearchListingQuery } from "~/utils/searchListing"

describe("search listing query", () => {
    it("reads the term, filters and sort from the URL", () => {
        expect(
            parseSearchListingQuery({
                q: "  wool coat ",
                sort: "price_asc",
                categories: "pcat_1,pcat_2",
                collections: "pcol_1",
                types: ["ptyp_1"],
                tags: "ptag_1",
                stock: "1",
                min_price: "10",
                max_price: "-5"
            })
        ).toEqual({
            q: "wool coat",
            sort: "price_asc",
            childCategoryIds: ["pcat_1", "pcat_2"],
            collectionIds: ["pcol_1"],
            typeIds: ["ptyp_1"],
            tagIds: ["ptag_1"],
            inStockOnly: true,
            minPrice: 10,
            maxPrice: null
        })
    })

    it("falls back to relevance for an unknown sort", () => {
        expect(parseSearchListingQuery({ q: "coat", sort: "-title" }).sort).toBe(DEFAULT_SEARCH_SORT)
    })

    it("writes only what differs from the defaults", () => {
        const state = parseSearchListingQuery({ q: "coat" })

        expect(toSearchListingQuery(state)).toEqual({ q: "coat" })
        expect(toSearchListingQuery({ ...state, sort: "newest", tagIds: ["a", "b"], inStockOnly: true, maxPrice: 40 }, 3)).toEqual({
            q: "coat",
            page: "3",
            sort: "newest",
            tags: "a,b",
            stock: "1",
            max_price: "40"
        })
    })

    it("round-trips through the URL", () => {
        const query = { q: "coat", sort: "price_desc", categories: "pcat_1", min_price: "5" }

        expect(toSearchListingQuery(parseSearchListingQuery(query))).toEqual(query)
    })
})
