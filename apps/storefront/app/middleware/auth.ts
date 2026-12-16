// Applied by the account pages through definePageMeta; sends signed-out visitors to the sign-in page.
export default defineNuxtRouteMiddleware(async () => {
    const customerStore = useCustomerStore()
    const localePath = useLocalePath()

    if (customerStore.isAuthenticated) {
        return undefined
    }

    try {
        const fetchCustomer = import.meta.server ? useRequestFetch() : $fetch
        const { customer } = await fetchCustomer<{ customer: typeof customerStore.customer }>("/api/account/me", {
            credentials: "include"
        })

        customerStore.setCustomer(customer ?? null)
    } catch {
        customerStore.clearCustomer()
    }

    if (!customerStore.isAuthenticated) {
        return navigateTo(localePath("/signin"))
    }

    return undefined
})
