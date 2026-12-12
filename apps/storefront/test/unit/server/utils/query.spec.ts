import { describe, expect, it } from "vitest"

import { parseIds, parsePriceFilter } from "../../../../server/utils/query"

describe("parseIds", () => {
    it("reads comma-separated and repeated values, trimmed and without empty entries", () => {
        expect(parseIds("a, b,,c ")).toEqual(["a", "b", "c"])
        expect(parseIds(["a,b", " c"])).toEqual(["a", "b", "c"])
        expect(parseIds(undefined)).toEqual([])
        expect(parseIds({ id: "a" })).toEqual([])
    })
})

describe("parsePriceFilter", () => {
    it("accepts non-negative numbers and rejects the rest", () => {
        expect(parsePriceFilter("12.5")).toBe(12.5)
        expect(parsePriceFilter("0")).toBe(0)
        expect(parsePriceFilter("-1")).toBeNull()
        expect(parsePriceFilter("abc")).toBeNull()
        expect(parsePriceFilter("")).toBeNull()
        expect(parsePriceFilter(undefined)).toBeNull()
    })
})
