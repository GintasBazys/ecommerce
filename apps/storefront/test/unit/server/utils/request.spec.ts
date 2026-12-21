import { describe, expect, it } from "vitest"

import { isMedusaId } from "../../../../server/utils/request"

describe("isMedusaId", () => {
    it("accepts an id with the model's prefix", () => {
        expect(isMedusaId("cali_01KABCDEF", "cali")).toBe(true)
    })

    it("accepts a bare id when the model has no prefix", () => {
        expect(isMedusaId("01KABCDEFGHJKMNPQRSTVWXYZ0")).toBe(true)
    })

    it.each([
        ["another model's prefix", "cuaddr_01KABC", "cali"],
        ["only the prefix", "cali_", "cali"],
        ["an encoded dot segment", "%2e%2e", undefined],
        ["a dot segment", "..", undefined],
        ["a query", "cali_1?fields=*", "cali"],
        ["a path", "cali_1/x", "cali"],
        ["nothing", undefined, "cali"]
    ])("refuses %s", (_case, value, prefix) => {
        expect(isMedusaId(value, prefix)).toBe(false)
    })
})
