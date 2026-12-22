import { beforeEach, describe, expect, it, vi } from "vitest"

import { stubRouteGlobals } from "../../../utils/server-route"

const { fetchMedusaJson } = vi.hoisted(() => ({ fetchMedusaJson: vi.fn() }))

vi.mock("../../../../server/utils/medusa-proxy", () => ({ fetchMedusaJson, toUpstreamError: (error: unknown) => error }))

async function listReviews(productId: unknown, limit = "5") {
    stubRouteGlobals(undefined)
    vi.stubGlobal("getQuery", () => ({ product_id: productId, limit }))
    return (await import("../../../../server/api/reviews/list-reviews")).default({} as never)
}

describe("GET /api/reviews/list-reviews", () => {
    beforeEach(() => vi.clearAllMocks())

    it("asks Medusa for the product's reviews", async () => {
        fetchMedusaJson.mockResolvedValue({ reviews: [] })

        await expect(listReviews("prod_01ABC")).resolves.toEqual({ reviews: [] })
        expect(fetchMedusaJson).toHaveBeenCalledWith({}, "/store/products/prod_01ABC/reviews?limit=5&offset=0", { method: "GET" })
    })

    it("caps the page size", async () => {
        fetchMedusaJson.mockResolvedValue({ reviews: [] })

        await listReviews("prod_01ABC", "1000000")
        expect(fetchMedusaJson).toHaveBeenCalledWith({}, "/store/products/prod_01ABC/reviews?limit=48&offset=0", { method: "GET" })
    })

    it.each(["../orders/order_01ABC#", "order_01ABC", ["prod_1", "prod_2"], "", undefined])("refuses %s as a product id", async (productId) => {
        await expect(listReviews(productId)).rejects.toMatchObject({ statusCode: 400 })
        expect(fetchMedusaJson).not.toHaveBeenCalled()
    })
})
