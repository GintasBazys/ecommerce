import { vi } from "vitest"

import type { ApiErrorData } from "~~/shared/api-errors"

// h3's createError, close enough for asserting on statusCode, statusMessage and data.
export function createH3Error(input: { statusCode: number; statusMessage: string; data?: ApiErrorData }) {
    return Object.assign(new Error(input.statusMessage), input)
}

// Stubs the Nitro auto-imports a body-reading route uses, so its handler can be imported and called
// directly. Import the handler after calling this.
export function stubRouteGlobals(body: unknown): void {
    vi.stubGlobal("createError", createH3Error)
    vi.stubGlobal("defineEventHandler", <T>(value: T) => value)
    vi.stubGlobal("readBody", async () => body)
}

// What requireTurnstile throws for a bad token.
export function turnstileFailure() {
    const message = "We couldn't verify that you're human. Please try again."
    return createH3Error({ statusCode: 400, statusMessage: message, data: { customerMessage: message, code: "verification_failed" } })
}
