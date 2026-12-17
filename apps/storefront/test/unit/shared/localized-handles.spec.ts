import { describe, expect, it } from "vitest"

import { ALL_PRODUCTS_HANDLES, handleForLanguage, isAllProductsHandle } from "~~/shared/localized-handles"

describe("localized handles", () => {
    it("uses the language's own handle, else the English one", () => {
        const handles = { "en-US": "shirts", "lt-LT": "marskiniai" }
        expect(handleForLanguage(handles, "lt-LT")).toBe("marskiniai")
        expect(handleForLanguage({ "en-US": "shirts" }, "lt-LT")).toBe("shirts")
        expect(handleForLanguage(handles, undefined)).toBe("shirts")
    })

    it("names the all-products listing in each language", () => {
        expect(handleForLanguage(ALL_PRODUCTS_HANDLES, "lt-LT")).toBe("visos-prekes")
        expect(handleForLanguage(ALL_PRODUCTS_HANDLES, "en-US")).toBe("all-products")
        expect(isAllProductsHandle("visos-prekes")).toBe(true)
        expect(isAllProductsHandle("all-products")).toBe(true)
        expect(isAllProductsHandle("shirts")).toBe(false)
    })
})
