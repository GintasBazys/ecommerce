import type { RouteLocationNormalized } from "vue-router"

import { useCookieConsent } from "~/composables/shared/useCookieConsent"
import { deleteGaCookies, gtagScriptUrl, initGtag, setGtagDisabled } from "~/utils/google-analytics"

// Google Analytics 4, only for shoppers who accept analytics cookies in the cookie banner: gtag.js is not
// even downloaded before that. Declining later (footer "Cookie settings") stops it and deletes its cookies.
// It runs on the main thread: Partytown was tried and dropped, because calls from the page never reached
// gtag in its worker (CLEANUP_PLAN.md, Phase 0).
export default defineNuxtPlugin((nuxtApp) => {
    const measurementId = useRuntimeConfig().public.googleAnalyticsId

    if (!measurementId) {
        return
    }

    const { analyticsAllowed } = useCookieConsent()
    const router = useRouter()
    const scriptAdded = ref<boolean>(false)

    useHead(() => (scriptAdded.value ? { script: [{ key: "gtag", src: gtagScriptUrl(measurementId), async: true }] } : {}))

    function sendPageView(): void {
        window.gtag?.("event", "page_view", {
            page_location: window.location.href,
            page_title: document.title,
            site_language: nuxtApp.$i18n.locale.value
        })
    }

    function start(): void {
        if (scriptAdded.value) {
            setGtagDisabled(measurementId, false)
            window.gtag?.("consent", "update", { analytics_storage: "granted" })
        } else {
            initGtag(measurementId)
            scriptAdded.value = true
        }

        sendPageView()
    }

    function stop(): void {
        window.gtag?.("consent", "update", { analytics_storage: "denied" })
        setGtagDisabled(measurementId, true)
        deleteGaCookies()
    }

    // Started here rather than on mount, so events from the first page's setup (an order confirmation's
    // purchase) are queued instead of lost.
    if (analyticsAllowed.value) {
        start()
    }

    watch(analyticsAllowed, (allowed) => (allowed ? start() : stop()))

    // A hash change is not a new page.
    const pageKey = (route: RouteLocationNormalized): string => route.fullPath.split("#")[0]!

    router.afterEach((to, from, failure) => {
        if (failure || !scriptAdded.value || !analyticsAllowed.value || pageKey(to) === pageKey(from)) {
            return
        }

        // After the new page has set its title.
        setTimeout(sendPageView, 0)
    })
})
