<script setup lang="ts">
import type { OrderReturnsResponse } from "~~/shared/returns"

import OrderInvoice from "@/components/Orders/OrderInvoice.vue"
import { useAccountOrder } from "~/composables/account/useAccountOrder"
import { useMedusaLocale } from "~/composables/shared/useMedusaLocale"
import { routeParamString } from "~/utils/routeParams"

definePageMeta({
    layout: "account",
    middleware: ["auth"]
})

// The layout reads the same request for the "Order #N" title.
const { data: order, pending, error, refresh } = await useAccountOrder()

// What can be returned, the reasons to choose from and earlier requests, loaded after the page; the
// order shows without them if this fails. The locale gets the return reasons in the page's language.
const route = useRoute()
const locale = useMedusaLocale()
const orderId = computed<string>(() => routeParamString(route.params.id))
const { data: returnsData, refresh: refreshReturns } = useLazyFetch<OrderReturnsResponse>(
    () => `/api/orders/${encodeURIComponent(orderId.value)}/returns`,
    { credentials: "include", server: false, query: { locale } }
)

async function onReturnsChanged(): Promise<void> {
    await Promise.all([refresh(), refreshReturns()])
}
</script>

<template>
    <OrderInvoice
        :order="order"
        :pending="pending"
        :failed="Boolean(error)"
        :returns="returnsData"
        @returns-changed="onReturnsChanged"
    />
</template>
