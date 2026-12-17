import { mountSuspended } from "@nuxt/test-utils/runtime"
import { afterEach, describe, expect, it } from "vitest"
import { defineComponent, h } from "vue"

import { useSiteIdentity } from "~/composables/shared/useStructuredData"
import { cleanupMountedWrappers, trackWrapper } from "~~/test/utils/dom"

async function siteIdentityAt(route: string) {
    let identity: ReturnType<typeof useSiteIdentity> | undefined
    const Probe = defineComponent({
        setup() {
            identity = useSiteIdentity()
            return () => h("div")
        }
    })

    trackWrapper(await mountSuspended(Probe, { route }))
    if (!identity) {
        throw new Error("useSiteIdentity did not run")
    }
    return identity
}

describe("useSiteIdentity", () => {
    afterEach(() => cleanupMountedWrappers())

    it("builds page URLs from English paths in the current language", async () => {
        const { siteUrl, pageUrl, absoluteUrl } = await siteIdentityAt("/lt/apie-mus")

        expect(pageUrl("/")).toBe(`${siteUrl.value}/lt`)
        expect(pageUrl("/product/blue-tee")).toBe(`${siteUrl.value}/lt/preke/blue-tee`)
        expect(pageUrl("/special-offers?page=2")).toBe(`${siteUrl.value}/lt/specialus-pasiulymai?page=2`)
        expect(absoluteUrl("/images/logo.svg")).toBe(`${siteUrl.value}/images/logo.svg`)
    })

    it("keeps English page URLs unprefixed", async () => {
        const { siteUrl, pageUrl } = await siteIdentityAt("/about")

        expect(pageUrl("/product/blue-tee")).toBe(`${siteUrl.value}/product/blue-tee`)
    })
})
