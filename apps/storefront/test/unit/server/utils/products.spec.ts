import { beforeEach, describe, expect, it, vi } from "vitest"

import { fetchAllStoreProducts } from "../../../../server/utils/products"

const fetchMedusaJson = vi.hoisted(() => vi.fn())
vi.mock("#server/utils/medusa-proxy", () => ({ fetchMedusaJson }))

// A catalogue of `total` products that answers the page each request asks for.
function catalogue(total: number) {
    fetchMedusaJson.mockImplementation((_event: unknown, path: string) => {
        const params = new URL(path, "http://medusa.test").searchParams
        const offset = Number(params.get("offset"))
        const length = Math.max(0, Math.min(Number(params.get("limit")), total - offset))
        const products = Array.from({ length }, (_, index) => offset + index)
        return Promise.resolve({ products, count: total })
    })
}

const fetchAll = () => fetchAllStoreProducts<number>({} as never, new URLSearchParams({ fields: "id" }))

describe("fetchAllStoreProducts", () => {
    beforeEach(() => fetchMedusaJson.mockReset())

    it("pages through the whole catalogue in order", async () => {
        catalogue(450)

        expect(await fetchAll()).toEqual(Array.from({ length: 450 }, (_, index) => index))
        expect(fetchMedusaJson).toHaveBeenCalledTimes(3)
    })

    it("makes one request for an empty catalogue, and stops at 3000 products", async () => {
        catalogue(0)
        expect(await fetchAll()).toEqual([])
        expect(fetchMedusaJson).toHaveBeenCalledTimes(1)

        catalogue(5000)
        expect(await fetchAll()).toHaveLength(3000)
    })
})
