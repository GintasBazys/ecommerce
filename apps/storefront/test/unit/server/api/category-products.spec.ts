import { beforeEach, describe, expect, it, vi } from "vitest"

import type { StoreSearchRequest } from "../../../../server/utils/product-search"

const { fetchMedusaJson } = vi.hoisted(() => ({ fetchMedusaJson: vi.fn() }))

vi.mock("../../../../server/utils/medusa-proxy", () => ({
    fetchMedusaJson,
    toUpstreamError: (error: unknown) => error
}))

function createError(input: { statusCode: number; statusMessage: string }) {
    return Object.assign(new Error(input.statusMessage), input)
}

function mockMedusa() {
    fetchMedusaJson.mockImplementation(async (_event: unknown, path: string) => {
        if (path.startsWith("/store/regions/")) {
            return { region: { currency_code: "eur" } }
        }
        if (path === "/store/search") {
            return {
                results: [
                    {
                        hits: [{ id: "prod_b" }, { id: "prod_a" }],
                        facets: {
                            category_ids: { type: "value", values: [{ value: "pcat_jeans", count: 2 }] },
                            price_eur: { type: "stats", min: 10, max: 50, count: 2 }
                        },
                        metadata: { skip: 9, take: 9, count: 11 }
                    }
                ]
            }
        }
        if (path.startsWith("/store/products?")) {
            return { products: [{ id: "prod_a" }, { id: "prod_b" }] }
        }
        if (path.startsWith("/store/product-categories?")) {
            return { product_categories: [{ id: "pcat_jeans", name: "Jeans" }] }
        }
        throw new Error(`Unexpected Medusa call ${path}`)
    })
}

function searchBody(): StoreSearchRequest {
    const call = fetchMedusaJson.mock.calls.find(([, path]) => path === "/store/search")!
    return JSON.parse((call[2] as { body: string }).body) as StoreSearchRequest
}

describe("GET /api/products/category-products", () => {
    beforeEach(() => {
        fetchMedusaJson.mockReset()
        mockMedusa()
        vi.stubGlobal("createError", createError)
        vi.stubGlobal("defineEventHandler", <T>(handler: T) => handler)
        vi.stubGlobal("setHeader", vi.fn())
    })

    it("lists one page of the category from the search index", async () => {
        vi.stubGlobal("getQuery", () => ({
            region_id: "reg_eu",
            country_code: "lt",
            category_id: "pcat_pants",
            child_category_ids: "pcat_jeans",
            in_stock_only: "true",
            order: "title",
            limit: "9",
            offset: "9"
        }))
        const handler = (await import("../../../../server/api/products/category-products")).default

        const result = await handler({} as never)

        expect(result).toEqual({
            products: [expect.objectContaining({ id: "prod_b", summary: "" }), expect.objectContaining({ id: "prod_a" })],
            count: 11,
            facets: { categories: [{ id: "pcat_jeans", label: "Jeans", count: 2 }], collections: [], types: [], tags: [] },
            priceRange: { min: 10, max: 50, currencyCode: "eur" }
        })

        const body = searchBody()
        // The page's category scopes through its own field, so the subcategory facet stays within the category.
        expect(body.filters).toEqual({ q: "", scope_category_ids: "pcat_pants", category_ids: { $overlaps: ["pcat_jeans"] }, in_stock: true })
        expect(body.pagination).toEqual({ skip: 9, take: 9, order: { title_sort: "ASC" } })

        const productsPath = fetchMedusaJson.mock.calls.map(([, path]) => path as string).find((path) => path.startsWith("/store/products?"))!
        const params = new URL(productsPath, "https://medusa.example").searchParams
        expect(params.getAll("id[]")).toEqual(["prod_b", "prod_a"])
        expect(params.get("fields")?.split(",")).toEqual(
            expect.arrayContaining([
                "images.url",
                "*variants.calculated_price",
                "+variants.inventory_quantity",
                "+variants.manage_inventory",
                "+variants.allow_backorder"
            ])
        )
        // Cards need no collection, type or category.
        expect(params.get("fields")).not.toContain("collection")
    })

    it("lists all products newest first when no category or known order is given", async () => {
        vi.stubGlobal("getQuery", () => ({ region_id: "reg_eu", order: "popularity" }))
        const handler = (await import("../../../../server/api/products/category-products")).default

        await handler({} as never)

        const body = searchBody()
        expect(body.filters).toEqual({ q: "" })
        expect(body.pagination).toEqual({ skip: 0, take: 9, order: { created_at: "DESC" } })
    })

    it("rejects a missing region before contacting Medusa", async () => {
        vi.stubGlobal("getQuery", () => ({ category_id: "pcat_pants" }))
        const handler = (await import("../../../../server/api/products/category-products")).default

        await expect(handler({} as never)).rejects.toMatchObject({ statusCode: 400 })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })
})
