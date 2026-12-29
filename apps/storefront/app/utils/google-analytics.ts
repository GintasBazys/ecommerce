// Browser-side gtag.js setup, used by app/plugins/google-analytics.client.ts. GA runs only after the shopper
// accepts analytics cookies; the shop runs no ads, so every advertising signal stays off.

export function gtagScriptUrl(measurementId: string): string {
    return `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
}

// Query parameters GA may see: campaign tags and the shop's search words. Everything else is dropped, because some
// addresses hold secrets or personal data (a password reset's token and email, a social sign-in's code and state,
// a payment's client secret).
const REPORTED_QUERY_KEYS = new Set(["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "utm_id", "gclid", "q"])

// The address as GA may record it. A page opened directly has no referrer, which stays "".
export function toReportedUrl(href: string): string {
    if (!href) {
        return ""
    }

    const url = new URL(href)
    for (const key of [...url.searchParams.keys()]) {
        if (!REPORTED_QUERY_KEYS.has(key)) {
            url.searchParams.delete(key)
        }
    }
    url.hash = ""

    return url.href
}

// Without these, gtag.js adds the full address of the page, and of the one before it, to every event. Call it before
// anything is sent and again on every new page.
export function setReportedPage(): void {
    window.gtag?.("set", { page_location: toReportedUrl(window.location.href), page_referrer: toReportedUrl(document.referrer) })
}

// Defines the gtag queue and configures the tag. Calls made before gtag.js loads wait in dataLayer.
export function initGtag(measurementId: string): void {
    window.dataLayer = window.dataLayer || []
    window.gtag = function gtag() {
        // gtag.js only reads Arguments objects from the data layer, not arrays.
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer!.push(arguments)
    }

    window.gtag("consent", "default", {
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied"
    })
    setReportedPage()
    window.gtag("js", new Date())
    // No send_page_view: false: gtag.js counts the first page regardless, so the plugin sends only later ones.
    window.gtag("config", measurementId, { allow_google_signals: false, allow_ad_personalization_signals: false })
}

// Google's opt-out flag: while it is true, gtag.js sends nothing for this measurement ID.
export function setGtagDisabled(measurementId: string, disabled: boolean): void {
    ;(window as unknown as Record<string, unknown>)[`ga-disable-${measurementId}`] = disabled
}

// GA's own cookies (_ga, _ga_<container>). gtag.js sets them on the widest domain it may, so each is
// cleared on the host and on every parent domain.
export function deleteGaCookies(): void {
    const hostParts = window.location.hostname.split(".")
    const domains = ["", ...hostParts.slice(0, -1).map((_, index) => `.${hostParts.slice(index).join(".")}`)]
    const names = document.cookie.split(";").map((cookie) => cookie.split("=")[0]!.trim())

    for (const name of names) {
        if (name !== "_ga" && !name.startsWith("_ga_")) {
            continue
        }

        for (const domain of domains) {
            document.cookie = `${name}=; Max-Age=0; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domain ? `; domain=${domain}` : ""}`
        }
    }
}
