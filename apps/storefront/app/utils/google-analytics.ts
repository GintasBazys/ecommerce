// Browser-side gtag.js setup, used by app/plugins/google-analytics.client.ts. GA runs only after the shopper
// accepts analytics cookies; the shop runs no ads, so every advertising signal stays off.

export function gtagScriptUrl(measurementId: string): string {
    return `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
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
    window.gtag("js", new Date())
    window.gtag("config", measurementId, {
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        // Page views are sent by the plugin, after each navigation has set the new page's title.
        send_page_view: false
    })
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
