import { vi } from "vitest"

// h3's createError, close enough for asserting on statusCode and statusMessage.
export function createH3Error(input: { statusCode: number; statusMessage: string }) {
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
    return createH3Error({ statusCode: 400, statusMessage: "We couldn't verify that you're human. Please try again." })
}
