
import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { TurnstileChallengeInstance } from "~/types/forms"

import TurnstileChallenge from "~/components/Forms/TurnstileChallenge.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

type RenderOptions = {
    action?: string
    callback?: (token: string) => void
    "error-callback"?: (code?: string) => boolean | undefined
    "unsupported-callback"?: () => void
}

// A stand-in for Cloudflare's script that lets each test decide when and how the check finishes.
function fakeTurnstile() {
    let options: RenderOptions = {}

    return {
        get options() {
            return options
        },
        render: vi.fn((_container: HTMLElement, renderOptions: RenderOptions) => {
            options = renderOptions
            return "widget-1"
        }),
        reset: vi.fn(),
        remove: vi.fn()
    }
}

async function mountChallenge() {
    const wrapper = trackWrapper(await mountSuspended(TurnstileChallenge, { props: { action: "newsletter" } }))
    return { wrapper, challenge: wrapper.vm as unknown as TurnstileChallengeInstance }
}

describe("TurnstileChallenge", () => {
    let turnstile: ReturnType<typeof fakeTurnstile>

    beforeEach(() => {
        useRuntimeConfig().public.TURNSTILE_SITE_KEY = "site-key"
        turnstile = fakeTurnstile()
        vi.stubGlobal("turnstile", turnstile)
    })

    afterEach(() => {
        vi.unstubAllGlobals()
        cleanupMountedWrappers()
    })

    it("waits for a check still running and renders the widget for the form's action", async () => {
        const { challenge } = await mountChallenge()

        const pending = challenge.getToken()
        await vi.waitFor(() => expect(turnstile.render).toHaveBeenCalledTimes(1))
        expect(turnstile.options.action).toBe("newsletter")

        turnstile.options.callback?.("token-1")
        await expect(pending).resolves.toBe("token-1")
    })

    it("reuses an unused token and resets the widget once it has been sent", async () => {
        const { challenge } = await mountChallenge()
        const first = challenge.getToken()
        await vi.waitFor(() => expect(turnstile.render).toHaveBeenCalled())
        turnstile.options.callback?.("token-1")
        await first

        await expect(challenge.getToken()).resolves.toBe("token-1")

        challenge.reset()
        expect(turnstile.reset).toHaveBeenCalledWith("widget-1")
    })

    it("returns null and shows why when the check fails, then starts a fresh check on retry", async () => {
        const { wrapper, challenge } = await mountChallenge()
        const first = challenge.getToken()
        await vi.waitFor(() => expect(turnstile.render).toHaveBeenCalled())
        turnstile.options["unsupported-callback"]?.()

        await expect(first).resolves.toBeNull()
        await vi.waitFor(() => expect(wrapper.get('[role="alert"]').text()).toContain("does not support"))

        const retry = challenge.getToken()
        expect(turnstile.reset).toHaveBeenCalledWith("widget-1")
        turnstile.options.callback?.("token-2")
        await expect(retry).resolves.toBe("token-2")
    })

    it("explains a domain the widget is not set up for", async () => {
        const { wrapper, challenge } = await mountChallenge()
        const pending = challenge.getToken()
        await vi.waitFor(() => expect(turnstile.render).toHaveBeenCalled())
        turnstile.options["error-callback"]?.("110200")

        await expect(pending).resolves.toBeNull()
        await vi.waitFor(() => expect(wrapper.get('[role="alert"]').text()).toContain("not configured for this domain"))
    })

    it("shows a server rejection where the challenge is", async () => {
        const { wrapper, challenge } = await mountChallenge()

        challenge.showVerificationFailed()

        await vi.waitFor(() => expect(wrapper.get('[role="alert"]').text()).toContain("Security verification failed"))
    })
})
