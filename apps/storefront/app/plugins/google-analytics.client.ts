import { useCookieConsent } from "~/composables/shared/useCookieConsent"
import { deleteGaCookies, gtagScriptUrl, initGtag, setGtagDisabled, setReportedPage, toReportedUrl } from "~/utils/google-analytics"
import { STRIPE_SECRET_QUERY_KEY } from "~/utils/stripePayment"

// Google Analytics 4, only for shoppers who accept analytics cookies in the cookie banner: gtag.js is not
// even downloaded before that. Declining later (footer "Cookie settings") stops it and deletes its cookies.
// It runs on the main thread: Partytown was tried and dropped, because calls from the page never reached
// gtag in its worker (CLEANUP_PLAN.md, Phase 0).
// GA counts the first page itself when it starts. Later pages are sent from here once Nuxt has rendered them,
// so they carry the new page's title: GA's own history-based page views ("Page changes based on browser
// history events" in the web stream) go out before data-driven titles are set, and must be turned off.
export default defineNuxtPlugin((nuxtApp) => {
    const measurementId = useRuntimeConfig().public.googleAnalyticsId

    if (!measurementId) {
        return
    }

    const { analyticsAllowed } = useCookieConsent()
    const router = useRouter()
    const scriptAdded = ref<boolean>(false)
    // The page last counted, without its #hash, so a link to a section of the same page is not a new page view.
    let countedPage = ""

    useHead(() => (scriptAdded.value ? { script: [{ key: "gtag", src: gtagScriptUrl(measurementId), async: true }] } : {}))

    const currentPage = (): string => router.currentRoute.value.fullPath.split("#")[0]!

    function sendPageView(): void {
        countedPage = currentPage()
        window.gtag?.("event", "page_view", {
            page_location: toReportedUrl(window.location.href),
            page_title: document.title,
            site_language: nuxtApp.$i18n.locale.value
        })
    }

    // GA sends the address of the page it starts on by itself, so it does not start where that holds a payment's secret.
    const isSecretPage = (): boolean => STRIPE_SECRET_QUERY_KEY in router.currentRoute.value.query

    function start(): void {
        if (isSecretPage()) {
            return
        }

        if (!scriptAdded.value) {
            initGtag(measurementId)
            scriptAdded.value = true
            countedPage = currentPage()
            return
        }

        // Accepted again after declining: GA has already started on this page load, so it counts nothing itself.
        setGtagDisabled(measurementId, false)
        window.gtag?.("consent", "update", { analytics_storage: "granted" })
        sendPageView()
    }

    function stop(): void {
        // The opt-out flag first: with consent denied alone, gtag.js would still send cookieless pings.
        setGtagDisabled(measurementId, true)
        window.gtag?.("consent", "update", { analytics_storage: "denied" })
        deleteGaCookies()
    }

    // Started here rather than on mount, so events from the first page's setup (an order confirmation's
    // purchase) are queued instead of lost.
    if (analyticsAllowed.value) {
        start()
    } else {
        // GA's cookies live longer than the consent they were set under.
        deleteGaCookies()
    }

    watch(analyticsAllowed, (allowed) => (allowed ? start() : stop()))

    // Before the next page's setup, so an order confirmation's purchase is counted, and with the right address.
    const removeGuard = router.afterEach(() => {
        setReportedPage()
        if (!scriptAdded.value && analyticsAllowed.value) {
            start()
        }
    })
    onScopeDispose(removeGuard)

    // After the new page has rendered; the timeout lets the head renderer, also deferred, set its title first.
    const removeHook = nuxtApp.hook("page:finish", () => {
        if (scriptAdded.value && analyticsAllowed.value && currentPage() !== countedPage) {
            setTimeout(sendPageView, 0)
        }
    })
    onScopeDispose(removeHook)
})
