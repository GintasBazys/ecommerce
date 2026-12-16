import type { InvoiceOrderDTO } from "~/types/orders"

import { routeParamString } from "~/utils/routeParams"

// The route name of /account/orders/[id] without its locale suffix, as useRouteBaseName gives it.
export const ACCOUNT_ORDER_ROUTE = "account-orders-id"

// The order shown on /account/orders/[id]. The account layout (for the page title) and the order page share one
// request through the common key; on other account pages the key is empty and nothing is fetched.
export function useAccountOrder() {
    const route = useRoute()
    const requestFetch = useRequestFetch()
    const routeBaseName = useRouteBaseName()

    const orderId = computed<string>(() => (routeBaseName(route) === ACCOUNT_ORDER_ROUTE ? routeParamString(route.params.id) : ""))

    return useAsyncData<InvoiceOrderDTO | null>(
        () => `account-order:${orderId.value}`,
        async () => {
            if (!orderId.value) {
                return null
            }

            const response = await requestFetch<{ order: InvoiceOrderDTO }>(`/api/orders/${encodeURIComponent(orderId.value)}`, {
                credentials: "include"
            })

            return response.order
        },
        { default: () => null }
    )
}
