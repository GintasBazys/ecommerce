import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { flushPromises } from "@vue/test-utils"
import { readBody } from "h3"
import { afterEach, describe, expect, it, vi } from "vitest"

import SocialPage from "~/pages/register/social.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

const sessionEndpoint = vi.fn()

registerEndpoint("/api/social/session", { method: "POST", handler: async (event) => sessionEndpoint(await readBody(event)) })

function fakeJwt(payload: Record<string, unknown>): string {
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
    return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.signature`
}

const jsonResponse = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } })

describe("social sign-in page", () => {
    afterEach(() => {
        cleanupMountedWrappers()
        vi.unstubAllGlobals()
    })

    it("creates a first-time customer without sending cookies to Medusa", async () => {
        const originalFetch = globalThis.fetch
        const medusaCalls: { path: string; credentials?: RequestCredentials }[] = []
        const medusaResponses = {
            "/auth/customer/google/callback": { token: fakeJwt({ auth_identity_id: "authid_1", actor_id: "" }) },
            "/store/identity": { authIdentity: { user_metadata: { email: "ada@example.com", given_name: "Ada", family_name: "Lovelace" } } },
            "/store/customers": { customer: { id: "cus_1" } },
            "/auth/token/refresh": { token: fakeJwt({ auth_identity_id: "authid_1", actor_id: "cus_1" }) }
        }

        vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
            const path = new URL(String(input), "http://medusa.test").pathname.replace(/^.*?(\/(auth|store)\/)/, "$1")
            if (path in medusaResponses) {
                medusaCalls.push({ path, credentials: init?.credentials })
                return Promise.resolve(jsonResponse(medusaResponses[path as keyof typeof medusaResponses]))
            }
            return originalFetch(input, init)
        })
        sessionEndpoint.mockReturnValue({ success: true, customer: { id: "cus_1", email: "ada@example.com" } })

        trackWrapper(await mountSuspended(SocialPage, { route: "/register/social?provider=google&state=state_1&code=code_1" }))
        await vi.waitFor(() => expect(sessionEndpoint).toHaveBeenCalled())
        await flushPromises()

        // The server compares this state with the one saved for the browser that started the sign-in.
        expect(sessionEndpoint).toHaveBeenCalledWith({ token: medusaResponses["/auth/token/refresh"].token, state: "state_1" })
        expect(medusaCalls.map((call) => call.path)).toEqual(["/auth/customer/google/callback", "/store/identity", "/store/customers", "/auth/token/refresh"])
        // A browser also signed in to the admin would otherwise get its admin session refreshed instead.
        expect(medusaCalls.every((call) => call.credentials !== "include")).toBe(true)
    })

    it("shows fixed copy, not Medusa's text, when the callback fails", async () => {
        const originalFetch = globalThis.fetch
        vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) =>
            String(input).includes("/auth/customer/google/callback")
                ? Promise.resolve(new Response(JSON.stringify({ message: "internal detail" }), { status: 400 }))
                : originalFetch(input, init)
        )
        vi.spyOn(console, "error").mockImplementation(() => {})

        const wrapper = trackWrapper(await mountSuspended(SocialPage, { route: "/register/social?provider=google&state=state_1&code=code_1" }))
        await vi.waitFor(() => expect(wrapper.text()).toContain("We couldn't sign you in with Google. Please try again."))

        expect(wrapper.text()).not.toContain("internal detail")
        expect(sessionEndpoint).not.toHaveBeenCalled()
    })

    it("does not show the provider's error description from the link", async () => {
        vi.spyOn(console, "error").mockImplementation(() => {})

        const wrapper = trackWrapper(await mountSuspended(SocialPage, {
            route: "/register/social?provider=google&error=access_denied&error_description=Call%20us%20at%20555-0100"
        }))
        await vi.waitFor(() => expect(wrapper.text()).toContain("Sign-in with Google was cancelled or failed. Please try again."))

        expect(wrapper.text()).not.toContain("555-0100")
    })
})
