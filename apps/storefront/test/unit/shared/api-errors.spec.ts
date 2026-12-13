import { describe, expect, it } from "vitest"

import { API_ERROR_MESSAGES, CustomerFacingError, getApiErrorCode, getApiErrorMessage, getApiErrorStatus } from "~~/shared/api-errors"

// The shape of the error $fetch rejects with when a request fails. A route's customerError marks its copy as
// data.customerMessage; framework errors and server failures carry only a statusMessage.
function fetchError(statusCode: number | undefined, statusMessage?: string, customerMessage?: string) {
    return Object.assign(new Error(`[POST] /api/test: ${statusCode ?? "<no response>"}`), {
        name: "FetchError",
        statusCode,
        statusMessage,
        data: statusMessage === undefined ? undefined : { statusCode, statusMessage, data: customerMessage === undefined ? undefined : { customerMessage } }
    })
}

describe("getApiErrorMessage", () => {
    it("shows a route's refusal marked as customer copy", () => {
        expect(getApiErrorMessage(fetchError(400, "Enter a promo code.", "Enter a promo code."), "Fallback")).toBe("Enter a promo code.")
        expect(getApiErrorMessage(fetchError(422, "Returns are unavailable.", "Returns are unavailable."), "Fallback")).toBe("Returns are unavailable.")
    })

    it("uses the caller's fallback for any message nobody marked for the shopper", () => {
        expect(getApiErrorMessage(fetchError(400), "Fallback")).toBe("Fallback")
        expect(getApiErrorMessage(fetchError(400, API_ERROR_MESSAGES.generic), "Fallback")).toBe("Fallback")
        expect(getApiErrorMessage(fetchError(405, "Method Not Allowed"), "Fallback")).toBe("Fallback")
        expect(getApiErrorMessage(fetchError(404, "Cannot find any path matching /api/test."), "Fallback")).toBe("Fallback")
        expect(getApiErrorMessage(fetchError(400, "Invalid JSON body"), "Fallback")).toBe("Fallback")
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
