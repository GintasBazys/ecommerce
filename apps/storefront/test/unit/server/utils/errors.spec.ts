import { beforeEach, describe, expect, it, vi } from "vitest"

import { customerError, serverFailure } from "../../../../server/utils/errors"
import { createH3Error } from "../../../utils/server-route"

describe("server error helpers", () => {
    beforeEach(() => {
        vi.stubGlobal("createError", createH3Error)
        vi.spyOn(console, "error").mockImplementation(() => {})
    })

    it("marks a refusal's copy, and its code, for the shopper", () => {
        expect(customerError(409, "This email is taken.", "email_taken")).toMatchObject({
            statusCode: 409,
            statusMessage: "This email is taken.",
            data: { customerMessage: "This email is taken.", code: "email_taken" }
        })
        expect(customerError(400, "Enter a promo code.")).toMatchObject({ data: { customerMessage: "Enter a promo code." } })
    })

    it("logs a server failure and sends unmarked generic copy", () => {
        const detail = { status: 500 }
        const error = serverFailure("Medusa returned no payment collection", detail)

        expect(error).toMatchObject({ statusCode: 502, statusMessage: "Something went wrong. Please try again." })
        expect((error as { data?: unknown }).data).toBeUndefined()
        expect(console.error).toHaveBeenCalledWith("Medusa returned no payment collection", detail)
        expect(serverFailure("Not configured", undefined, 500)).toMatchObject({ statusCode: 500 })
    })
})
