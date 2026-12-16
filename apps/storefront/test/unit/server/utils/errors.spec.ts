import { beforeEach, describe, expect, it, vi } from "vitest"

import { customerError, genericError, serverFailure } from "../../../../server/utils/errors"
import { createH3Error } from "../../../utils/server-route"

describe("server error helpers", () => {
    beforeEach(() => {
        vi.stubGlobal("createError", createH3Error)
        vi.spyOn(console, "error").mockImplementation(() => {})
    })

    it("marks a refusal's copy, and its code, for the shopper", () => {
        expect(customerError(409, "api.register.emailTaken", { code: "email_taken" })).toMatchObject({
            statusCode: 409,
            statusMessage: "api.register.emailTaken",
            data: { customerMessage: "api.register.emailTaken", code: "email_taken" }
        })
        expect(customerError(400, "api.returns.noteTooLong", { params: { max: 500 } })).toMatchObject({
            data: { customerMessage: "api.returns.noteTooLong", params: { max: 500 } }
        })
        expect(customerError(400, "api.cart.promoRequired")).toMatchObject({ data: { customerMessage: "api.cart.promoRequired" } })
    })

    it("sends unmarked generic copy for an error with nothing for the shopper", () => {
        const error = genericError(400)

        expect(error).toMatchObject({ statusCode: 400, statusMessage: "api.generic" })
        expect((error as { data?: unknown }).data).toBeUndefined()
    })

    it("logs a server failure and sends unmarked generic copy", () => {
        const detail = { status: 500 }
        const error = serverFailure(502, "Medusa returned no payment collection", detail)

        expect(error).toMatchObject({ statusCode: 502, statusMessage: "api.generic" })
        expect((error as { data?: unknown }).data).toBeUndefined()
        expect(console.error).toHaveBeenCalledWith("Medusa returned no payment collection", detail)
        expect(serverFailure(500, "Not configured")).toMatchObject({ statusCode: 500 })
    })
})
