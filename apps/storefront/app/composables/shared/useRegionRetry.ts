// Retries loading the shopper's region. Regional data feeds prices, carts and delivery countries across the app,
// so once it loads again the app reloads at the current route and boots with it.
export function useRegionRetry() {
    const regionStore = useRegionStore()
    const route = useRoute()

    const isRetrying = shallowRef<boolean>(false)
    const hasSucceeded = shallowRef<boolean>(false)

    async function retry(): Promise<void> {
        if (isRetrying.value || hasSucceeded.value) {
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
