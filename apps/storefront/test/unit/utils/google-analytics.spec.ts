import { afterEach, describe, expect, it, vi } from "vitest"

import { deleteGaCookies, gtagScriptUrl, initGtag, setGtagDisabled, toReportedUrl } from "../../../app/utils/google-analytics"

type FakeWindow = { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; location: { hostname: string; href: string } } & Record<string, unknown>

function stubBrowser(hostname: string, cookie = "") {
    const fakeWindow: FakeWindow = { location: { hostname, href: `https://${hostname}/reset-password?token=secret&email=a@example.com&utm_source=mail` } }
    const writes: string[] = []
    vi.stubGlobal("window", fakeWindow)
    vi.stubGlobal("document", {
        referrer: `https://${hostname}/register/social?code=secret&state=secret`,
        get cookie() {
            return cookie
        },
        set cookie(value: string) {
            writes.push(value)
        }
    })
    return { fakeWindow, writes }
}

describe("google analytics setup", () => {
    afterEach(() => vi.unstubAllGlobals())

    it("loads gtag.js for the measurement ID", () => {
        expect(gtagScriptUrl("G-TEST 1")).toBe("https://www.googletagmanager.com/gtag/js?id=G-TEST%201")
    })

    it("queues consent with every advertising signal denied, the page without its secrets, then the tag config without signals or ad personalization", () => {
        const { fakeWindow } = stubBrowser("shop.example.com")

        initGtag("G-TEST")
        fakeWindow.gtag?.("event", "page_view")
        const calls = (fakeWindow.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>))

        expect(calls[0]).toEqual([
            "consent",
            "default",
            { analytics_storage: "granted", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" }
        ])
        expect(calls[1]).toEqual([
            "set",
            {
                page_location: "https://shop.example.com/reset-password?utm_source=mail",
                page_referrer: "https://shop.example.com/register/social"
            }
        ])
        expect(calls[2]?.[0]).toBe("js")
        expect(calls[3]).toEqual([
            "config",
            "G-TEST",
            { allow_google_signals: false, allow_ad_personalization_signals: false }
        ])
        expect(calls[4]).toEqual(["event", "page_view"])
        // gtag.js only reads Arguments objects from the data layer.
        expect(Array.isArray(fakeWindow.dataLayer?.[0])).toBe(false)
    })

    it.each([
        ["https://shop.example.com/lt/search?q=red%20shoes&page=2#top", "https://shop.example.com/lt/search?q=red+shoes"],
        ["https://shop.example.com/payment-return?cart=cart_1&payment_intent_client_secret=pi_1_secret_1", "https://shop.example.com/payment-return"],
        ["https://shop.example.com/", "https://shop.example.com/"],
        ["android-app://com.google.android.googlequicksearchbox/", "android-app://com.google.android.googlequicksearchbox/"],
        ["", ""]
    ])("reports %s as %s", (href, reported) => {
        expect(toReportedUrl(href)).toBe(reported)
    })

    it("sets Google's opt-out flag for the measurement ID", () => {
        const { fakeWindow } = stubBrowser("shop.example.com")

        setGtagDisabled("G-TEST", true)
        expect(fakeWindow["ga-disable-G-TEST"]).toBe(true)
        setGtagDisabled("G-TEST", false)
        expect(fakeWindow["ga-disable-G-TEST"]).toBe(false)
    })

    it("deletes only GA's cookies, on the host and every parent domain", () => {
        const { writes } = stubBrowser("www.shop.example.com", "cookie_consent=declined; _ga=GA1.1.1; _ga_TEST=GS1.1; _gat=1")

        deleteGaCookies()

        const deleted = (name: string) => writes.filter((write) => write.startsWith(`${name}=;`))
        expect(deleted("_ga")).toEqual([
            "_ga=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/",
            "_ga=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.www.shop.example.com",
            "_ga=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.shop.example.com",
            "_ga=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.example.com"
        ])
        expect(deleted("_ga_TEST")).toHaveLength(4)
        expect(writes).toHaveLength(8)
    })
})
