// Retries loading the shopper's region. Regional data feeds prices, carts and delivery countries across the app,
// so once it loads again the app reloads at the current route and boots with it. The state is shared, so the
// site-wide notice and the checkout's own retry button show the same attempt.
export function useRegionRetry() {
    const regionStore = useRegionStore()
    const route = useRoute()

    // Stays true after a successful retry until the reload replaces the page, so the button cannot run twice.
    const isRetrying = useState<boolean>("region-retry:is-retrying", () => false)
    const hasSucceeded = useState<boolean>("region-retry:has-succeeded", () => false)

    async function retry(): Promise<void> {
        if (isRetrying.value) {
            return
        }

        isRetrying.value = true

        const result = await regionStore.fetchRegion()
        if (!result.success) {
            isRetrying.value = false
            return
        }

        hasSucceeded.value = true
        await nextTick()
        reloadNuxtApp({ path: route.fullPath, force: true })
    }

    return { isRetrying, hasSucceeded, retry }
}
