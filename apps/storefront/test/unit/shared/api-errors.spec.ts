import { describe, expect, it } from "vitest"

import { API_ERROR_MESSAGES, CustomerFacingError, getApiErrorCode, getApiErrorMessage, getApiErrorStatus } from "~~/shared/api-errors"

// The shape of the error $fetch rejects with when one of the storefront's API routes fails.
function fetchError(statusCode: number | undefined, statusMessage?: string) {
    return Object.assign(new Error(`[POST] /api/test: ${statusCode ?? "<no response>"}`), {
        name: "FetchError",
        statusCode,
        data: statusMessage === undefined ? undefined : { statusCode, statusMessage }
    })
}

describe("getApiErrorMessage", () => {
    it("shows a route's refusal", () => {
        expect(getApiErrorMessage(fetchError(400, "Enter a promo code."), "Fallback")).toBe("Enter a promo code.")
        expect(getApiErrorMessage(fetchError(422, "Returns are unavailable right now."), "Fallback")).toBe("Returns are unavailable right now.")
    })

    it("uses the caller's fallback when the route has nothing specific to say", () => {
        expect(getApiErrorMessage(fetchError(400), "Fallback")).toBe("Fallback")
        expect(getApiErrorMessage(fetchError(400, API_ERROR_MESSAGES.generic), "Fallback")).toBe("Fallback")
    })

    it("uses the caller's fallback for server errors, whatever their text", () => {
        expect(getApiErrorMessage(fetchError(500, "Server Error"), "Fallback")).toBe("Fallback")
        expect(getApiErrorMessage(fetchError(502, "Bad Gateway"), "Fallback")).toBe("Fallback")
    })

    it("says the store is having trouble when a dependency is down", () => {
        expect(getApiErrorMessage(fetchError(503, "Service Unavailable"), "Fallback")).toBe(API_ERROR_MESSAGES.unavailable)
    })

    it("shows the message of an error the app threw for the shopper", () => {
        expect(getApiErrorMessage(new CustomerFacingError("This product option is currently out of stock."), "Fallback"))
            .toBe("This product option is currently out of stock.")
    })

    it("tells the shopper to check their connection when no response arrived", () => {
        expect(getApiErrorMessage(fetchError(undefined), "Fallback")).toBe(API_ERROR_MESSAGES.offline)
    })

    it("never shows the transport text or an app error's own message", () => {
        expect(getApiErrorMessage(new Error("Payment intent response missing clientSecret"), "Fallback")).toBe("Fallback")
        expect(getApiErrorMessage("boom", "Fallback")).toBe("Fallback")
        expect(getApiErrorMessage(fetchError(400), "Fallback")).not.toContain("/api/test")
    })
})

describe("getApiErrorStatus", () => {
    it("reads the status wherever $fetch put it", () => {
        expect(getApiErrorStatus({ statusCode: 409 })).toBe(409)
        expect(getApiErrorStatus({ status: 401 })).toBe(401)
        expect(getApiErrorStatus({ response: { status: 404 } })).toBe(404)
        expect(getApiErrorStatus(new Error("offline"))).toBeNull()
    })
})

describe("getApiErrorCode", () => {
    it("reads a known code from the error body h3 sends", () => {
        expect(getApiErrorCode({ data: { statusMessage: "Taken", data: { code: "email_taken" } } })).toBe("email_taken")
    })

    it("ignores unknown codes and values that are not errors", () => {
        expect(getApiErrorCode({ data: { data: { code: "something_else" } } })).toBeNull()
        expect(getApiErrorCode({ data: "Bad Request" })).toBeNull()
        expect(getApiErrorCode(null)).toBeNull()
        expect(getApiErrorCode("boom")).toBeNull()
    })
})
