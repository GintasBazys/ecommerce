import type { AnalyticsEvents } from "~/utils/analytics"

import { useCookieConsent } from "~/composables/shared/useCookieConsent"

// Sends Google Analytics events (app/plugins/google-analytics.client.ts loads GA). Does nothing on the
// server, without a measurement ID, or unless the shopper accepted analytics cookies.
export function useAnalytics() {
    const measurementId = useRuntimeConfig().public.googleAnalyticsId
    const { analyticsAllowed } = useCookieConsent()
    const { locale } = useNuxtApp().$i18n

    // Returns whether the event was handed to GA.
    function track<E extends keyof AnalyticsEvents>(event: E, params: AnalyticsEvents[E]): boolean {
        if (import.meta.server || !measurementId || !analyticsAllowed.value || !window.gtag) {
            return false
        }

        // The page language, since product names follow it (the shopper's browser language is GA's own `language`).
        window.gtag("event", event, { ...params, site_language: locale.value })
        return true
    }

    return { track }
}
