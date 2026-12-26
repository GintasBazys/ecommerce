import { SENTRY_DATA_COLLECTION } from "~~/shared/sentry"

// Browser error tracking, loaded once the page is ready. A `sentry.client.config.ts` would make
// @sentry/nuxt put the SDK (about a third of the entry script) in front of hydration, so the client
// is set up here instead; server-side tracking still comes from `sentry.server.config.ts`.
// Vue and Nuxt errors raised before the SDK arrives are queued and reported once it has loaded.

// Redirects and client errors (such as 404s) are expected, not bugs.
function isIgnoredNuxtError(error: unknown): boolean {
    if (!isNuxtError(error)) {
        return false
    }
    const statusCode = error.statusCode
    return statusCode !== undefined && statusCode >= 300 && statusCode < 500
}

export default defineNuxtPlugin((nuxtApp) => {
    const { dsn, environment, release } = useRuntimeConfig().public.sentry
    if (!dsn) {
        return
    }

    const router = useRouter()
    const pending: unknown[] = []
    let captureError: ((error: unknown) => void) | null = null

    function report(error: unknown): void {
        if (isIgnoredNuxtError(error)) {
            return
        }
        if (captureError) {
            captureError(error)
        } else {
            pending.push(error)
        }
    }

    nuxtApp.hook("vue:error", report)
    nuxtApp.hook("app:error", report)

    onNuxtReady(async () => {
        // Destructured so the bundler keeps only what is used; a namespace import shipped Session Replay and the
        // feedback widget too (about 80 KB gzipped), which this shop does not turn on.
        const { browserTracingIntegration, captureException, init } = await import("@sentry/nuxt")
        init({
            dsn,
            // Empty means Sentry's own default: "production", and no release.
            environment: environment || undefined,
            release: release || undefined,
            tracesSampleRate: 0.1,
            // Sentry 11 always enables logs; drop them so the browser sends errors and traces only.
            beforeSendLog: () => null,
            dataCollection: SENTRY_DATA_COLLECTION,
            integrations: [browserTracingIntegration({ router, routeLabel: "path" })]
        })
        captureError = (error) => {
            captureException(error)
        }
        pending.splice(0).forEach(captureError)
    })
})
