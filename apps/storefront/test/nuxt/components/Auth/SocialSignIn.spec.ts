import { mountSuspended, registerEndpoint } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it, vi } from "vitest"

import SocialSignIn from "~/components/Auth/SocialSignIn.vue"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

let offered: string[] = []
registerEndpoint("/api/social/providers", () => offered)

describe("SocialSignIn", () => {
    afterEach(() => {
        cleanupMountedWrappers()
        clearNuxtData()
    })

    it("shows only the sign-ins the shop offers", async () => {
        offered = ["facebook"]
        const wrapper = trackWrapper(await mountSuspended(SocialSignIn))
        await vi.waitFor(() => expect(wrapper.findAll("button")).toHaveLength(1))

        await wrapper.get("button").trigger("click")
        expect(wrapper.emitted("select")).toEqual([["facebook"]])
    })

    it("shows nothing, not even the divider, when there are none", async () => {
        offered = []
        const wrapper = trackWrapper(await mountSuspended(SocialSignIn))
        await new Promise((resolve) => setTimeout(resolve, 50))

        expect(wrapper.text()).toBe("")
    })
})
