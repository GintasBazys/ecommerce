import { describe, expect, it } from "vitest"

import { parseCountryCode, parseIds, parseListingPage, parsePriceFilter } from "../../../../server/utils/query"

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

describe("parseListingPage", () => {
    it("reads whole numbers, caps the limit and falls back for the rest", () => {
        expect(parseListingPage({ limit: "08.7", offset: "16" }, { defaultLimit: 8, maxLimit: 48 })).toEqual({ limit: 8, offset: 16 })
        expect(parseListingPage({ limit: "100000", offset: "-1" }, { defaultLimit: 8, maxLimit: 48 })).toEqual({ limit: 48, offset: 0 })
        expect(parseListingPage({}, { defaultLimit: 8, maxLimit: 48 })).toEqual({ limit: 8, offset: 0 })
    })
})

describe("parseCountryCode", () => {
    it("accepts two letters, lowercased, and nothing else", () => {
        expect(parseCountryCode("LT")).toBe("lt")
        expect(parseCountryCode("ltu")).toBe("")
        expect(parseCountryCode(["lt"])).toBe("")
        expect(parseCountryCode(undefined)).toBe("")
    })
})
