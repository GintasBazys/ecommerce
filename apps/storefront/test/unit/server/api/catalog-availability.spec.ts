import { beforeEach, describe, expect, it, vi } from "vitest"

const { fetchMedusaJson } = vi.hoisted(() => ({ fetchMedusaJson: vi.fn() }))

vi.mock("../../../../server/utils/medusa-proxy", () => ({
    fetchMedusaJson,
    toUpstreamError: (error: unknown) => error
}))

const products = [
    { id: "stocked", variants: [{ id: "v1", manage_inventory: true, inventory_quantity: 2 }] },
    { id: "untracked", variants: [{ id: "v2", manage_inventory: false, inventory_quantity: 0 }] },
    { id: "backorder", variants: [{ id: "v3", manage_inventory: true, allow_backorder: true, inventory_quantity: 0 }] },
    { id: "sold-out", variants: [{ id: "v4", manage_inventory: true, inventory_quantity: 0 }] },
    { id: "unknown", variants: [{ id: "v5", manage_inventory: true }] },
    { id: "mixed", variants: [{ id: "v6", inventory_quantity: 0 }, { id: "v7", inventory_quantity: 1 }] },
    { id: "missing-id", variants: [{ manage_inventory: false }] },
    { id: "no-variants", variants: [] }
]

describe("catalog availability filters", () => {
    beforeEach(() => {
        vi.stubGlobal("defineEventHandler", <T>(handler: T) => handler)
        vi.stubGlobal("getQuery", () => ({ region_id: "reg_eu", in_stock_only: "true" }))
        vi.stubGlobal("readBody", async () => ({ q: "product" }))
        vi.stubGlobal("setHeader", vi.fn())
        fetchMedusaJson.mockResolvedValue({ products, count: products.length })
    })

    it.each([
        ["category", () => import("../../../../server/api/products/category-products")],
        ["search", () => import("../../../../server/api/search")]
    ])("applies the same availability policy in %s and requests its inputs", async (_name, loadHandler) => {
        const handler = (await loadHandler()).default
        const result = await handler({} as never)

        expect(result.products.map((product) => product.id).sort()).toEqual(["backorder", "mixed", "stocked", "untracked"])
        expect(result.count).toBe(4)
        const requestPath = fetchMedusaJson.mock.calls[0]![1] as string
        const fields = new URL(requestPath, "https://medusa.example").searchParams.get("fields")?.split(",")
        expect(fields).toEqual(expect.arrayContaining([
            "+variants.inventory_quantity",
            "+variants.manage_inventory",
            "+variants.allow_backorder"
        ]))
    })
})
