import { describe, expect, it } from "vitest"

import { API_ERROR_MESSAGES, getApiErrorCode, getApiErrorMessage, getApiErrorStatus } from "~~/shared/api-errors"

// The shape of the error $fetch rejects with when a request fails. A route's customerError marks its copy as
// data.customerMessage; framework errors and server failures carry only a statusMessage.
function fetchError(statusCode: number | undefined, statusMessage?: string, customerMessage?: string, params?: unknown) {
    return Object.assign(new Error(`[POST] /api/test: ${statusCode ?? "<no response>"}`), {
        name: "FetchError",
        statusCode,
        statusMessage,
        data: statusMessage === undefined ? undefined : { statusCode, statusMessage, data: customerMessage === undefined ? undefined : { customerMessage, params } }
    })
}

describe("getApiErrorMessage", () => {
    it("gives the message key a route marked as customer copy, with its parameters", () => {
        expect(getApiErrorMessage(fetchError(400, "api.cart.promoRequired", "api.cart.promoRequired"))).toEqual({ key: "api.cart.promoRequired" })
        expect(getApiErrorMessage(fetchError(400, "api.returns.noteTooLong", "api.returns.noteTooLong", { max: 500 }))).toEqual({
            key: "api.returns.noteTooLong",
            params: { max: 500 }
        })
    })

    it("drops parameters that are not plain text or numbers", () => {
        expect(getApiErrorMessage(fetchError(400, "api.cart.promoRequired", "api.cart.promoRequired", { bad: { nested: true } }))).toEqual({
            key: "api.cart.promoRequired"
        })
    })

    it("gives null, for the caller's fallback, when nobody marked a message for the shopper", () => {
        expect(getApiErrorMessage(fetchError(400))).toBeNull()
        expect(getApiErrorMessage(fetchError(400, API_ERROR_MESSAGES.generic))).toBeNull()
        expect(getApiErrorMessage(fetchError(405, "Method Not Allowed"))).toBeNull()
        expect(getApiErrorMessage(fetchError(404, "Cannot find any path matching /api/test."))).toBeNull()
        // Customer copy must be a message key; plain text from elsewhere is never shown.
        expect(getApiErrorMessage(fetchError(422, "Returns are unavailable.", "Returns are unavailable."))).toBeNull()
    })

    it("gives null for server errors, whatever their text", () => {
        expect(getApiErrorMessage(fetchError(500, "Server Error"))).toBeNull()
        expect(getApiErrorMessage(fetchError(502, "Bad Gateway"))).toBeNull()
    })

    it("says the store is having trouble when a dependency is down", () => {
        expect(getApiErrorMessage(fetchError(503, "Service Unavailable"))).toEqual({ key: API_ERROR_MESSAGES.unavailable })
    })

    it("tells the shopper to check their connection when no response arrived", () => {
        expect(getApiErrorMessage(fetchError(undefined))).toEqual({ key: API_ERROR_MESSAGES.offline })
    })

    it("never treats an app error or a thrown value as the shopper's connection", () => {
        expect(getApiErrorMessage(new Error("Payment intent response missing clientSecret"))).toBeNull()
        expect(getApiErrorMessage("boom")).toBeNull()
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
