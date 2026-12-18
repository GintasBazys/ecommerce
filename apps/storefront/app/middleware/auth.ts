// Applied by the account pages through definePageMeta; sends signed-out visitors to the sign-in page.
export default defineNuxtRouteMiddleware(async () => {
    const { $api } = useNuxtApp()
    const customerStore = useCustomerStore()
    const localePath = useLocalePath()

    if (customerStore.isAuthenticated) {
        return undefined
    }

    try {
        const { customer } = await $api<{ customer: typeof customerStore.customer }>("/api/account/me", {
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
