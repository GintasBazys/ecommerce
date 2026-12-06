<script setup lang="ts">
import type { PublicOrderStatus } from "@/types/order-status"
import type { BreadcrumbItem } from "~/types/breadcrumbs"

import PublicOrderStatusTracker from "@/components/Orders/PublicOrderStatusTracker.vue"
import InfoPage from "~/components/Shared/InfoPage.vue"
import { useSiteIdentity } from "~/composables/shared/useStructuredData"
import { INFO_PAGES } from "~/utils/info-pages"

const route = useRoute()
const { localizedPath } = useLocalizedPath()
const orderId = computed<string>(() => String(route.params.id || ""))
const orderStatusPath = computed<string>(() => localizedPath("/order-status"))
const contactPath = computed<string>(() => localizedPath("/contact"))

// Order links are personal; keep them out of search results.
const { siteName } = useSiteIdentity()
useHead({
    title: () => `${INFO_PAGES.orderStatus.title} | ${siteName.value}`,
    meta: [{ name: "robots", content: "noindex, nofollow" }]
})

const {
    data: orderRes,
    pending,
    error
} = await useFetch<{ order: PublicOrderStatus }>(() => `/api/orders/status/${encodeURIComponent(orderId.value)}`, {
    method: "GET"
})

const order = computed<PublicOrderStatus | null>(() => orderRes.value?.order ?? null)
const breadcrumbs = computed<BreadcrumbItem[]>(() => [
    { label: INFO_PAGES.orderStatus.breadcrumbLabel, to: orderStatusPath.value },
    { label: order.value ? `#${order.value.display_id || order.value.id}` : "Order" }
])
</script>

<template>
    <InfoPage :page="INFO_PAGES.orderStatus" intro="" :breadcrumbs="breadcrumbs">
        <div v-if="pending" class="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-slate-600" aria-live="polite">
            <span class="inline-flex h-5 w-5 animate-spin rounded-full border-2 border-slate-200 border-t-amber-500" aria-hidden="true"></span>
            Loading order status…
        </div>

        <section v-else-if="error" class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7" role="alert">
            <h2 class="text-xl font-bold tracking-tight text-slate-950">We could not find this order</h2>
            <p class="mt-2 max-w-xl text-base leading-7 text-slate-600">
                The link may be incomplete or the order ID may be wrong. Enter the ID from your confirmation email to try again.
            </p>
            <div class="mt-5 flex flex-col gap-3 sm:flex-row">
                <NuxtLink :to="orderStatusPath" class="ui-btn-primary px-6">Look up an order</NuxtLink>
                <NuxtLink :to="contactPath" class="ui-btn-secondary px-6">Contact us</NuxtLink>
            </div>
        </section>

        <PublicOrderStatusTracker v-else-if="order" :order="order" />
    </InfoPage>
</template>
