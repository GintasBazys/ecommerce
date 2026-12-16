import { describe, expect, it } from "vitest"

import { CustomerFacingError, useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"
import { MIN_PASSWORD_LENGTH } from "~~/shared/validation"

// A failed $fetch to one of the app's routes, with the copy a route marks for the shopper.
function fetchError(statusCode: number | undefined, customerMessage?: string, params?: Record<string, unknown>) {
    return Object.assign(new Error(`[POST] /api/test: ${statusCode ?? "<no response>"}`), {
        name: "FetchError",
        statusCode,
        data: { statusCode, data: customerMessage === undefined ? undefined : { customerMessage, params } }
    })
}

describe("useApiErrorMessage", () => {
    it("shows a route's message in the page's language, with its parameters", () => {
        const { apiErrorMessage } = useApiErrorMessage()

        expect(apiErrorMessage(fetchError(400, "api.returns.noteTooLong", { max: 500 }), "Fallback")).toBe("Keep the note under 500 characters")
    })

    it("fills in the password rules' minimum length for any message", () => {
        const { translateApiMessage } = useApiErrorMessage()

        expect(translateApiMessage({ key: "api.password.tooShort" })).toContain(String(MIN_PASSWORD_LENGTH))
    })

    it("shows the app's own copy unchanged", () => {
        const { apiErrorMessage } = useApiErrorMessage()

        expect(apiErrorMessage(new CustomerFacingError("Already translated."), "Fallback")).toBe("Already translated.")
    })

    it("uses the caller's fallback when the server has nothing for the shopper", () => {
        const { apiErrorMessage } = useApiErrorMessage()

        expect(apiErrorMessage(fetchError(500), "Fallback")).toBe("Fallback")
        expect(apiErrorMessage(new Error("internal detail"), "Fallback")).toBe("Fallback")
    })

    it("explains a lost connection", () => {
        const { apiErrorMessage, translateApiMessage } = useApiErrorMessage()

        expect(apiErrorMessage(fetchError(undefined), "Fallback")).toBe(translateApiMessage({ key: API_ERROR_MESSAGES.offline }))
    })
})
