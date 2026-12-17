<script setup lang="ts">
import type { PublicOrderStatus } from "@/types/order-status"
import type { BreadcrumbItem } from "~/types/breadcrumbs"

import PublicOrderStatusTracker from "@/components/Orders/PublicOrderStatusTracker.vue"
import BaseSpinner from "~/components/Shared/BaseSpinner.vue"
import InfoPage from "~/components/Shared/InfoPage.vue"
import { useSiteIdentity } from "~/composables/shared/useStructuredData"
import { INFO_PAGES } from "~/utils/info-pages"
import { routeParamString } from "~/utils/routeParams"

const route = useRoute()
const orderId = computed<string>(() => routeParamString(route.params.id))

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
    { label: INFO_PAGES.orderStatus.breadcrumbLabel, to: "/order-status" },
    { label: order.value ? `#${order.value.display_id || order.value.id}` : "Order" }
])
</script>

<template>
    <InfoPage :page="INFO_PAGES.orderStatus" intro="" :breadcrumbs="breadcrumbs">
        <div v-if="pending" class="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm text-ink-muted" aria-live="polite">
            <BaseSpinner size="md" class="text-accent-500" />
            Loading order status…
        </div>

        <section v-else-if="error" class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7" role="alert">
            <h2 class="text-xl font-bold tracking-tight text-ink-primary">We could not find this order</h2>
            <p class="mt-2 max-w-xl text-base leading-7 text-ink-muted">
                The link may be incomplete or the order ID may be wrong. Enter the ID from your confirmation email to try again.
            </p>
            <div class="mt-5 flex flex-col gap-3 sm:flex-row">
                <NuxtLinkLocale to="/order-status" class="ui-btn-primary px-6">Look up an order</NuxtLinkLocale>
                <NuxtLinkLocale to="/contact" class="ui-btn-secondary px-6">Contact us</NuxtLinkLocale>
            </div>
        </section>

        <PublicOrderStatusTracker v-else-if="order" :order="order" />
    </InfoPage>
</template>
