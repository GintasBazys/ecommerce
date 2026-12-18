<script setup lang="ts">
import type { OrderReturnsResponse } from "~~/shared/returns"

import OrderInvoice from "@/components/Orders/OrderInvoice.vue"
import { useAccountOrder } from "~/composables/account/useAccountOrder"
import { useApi } from "~/composables/shared/useApi"
import { routeParamString } from "~/utils/routeParams"

definePageMeta({
    layout: "account",
    middleware: ["auth"]
})

// The layout reads the same request for the "Order #N" title.
const { data: order, pending, error, refresh } = await useAccountOrder()

// What can be returned, the reasons to choose from and earlier requests, loaded after the page; the
// order shows without them if this fails.
const route = useRoute()
const orderId = computed<string>(() => routeParamString(route.params.id))
const { data: returnsData, refresh: refreshReturns } = useApi<OrderReturnsResponse>(
    () => `/api/orders/${encodeURIComponent(orderId.value)}/returns`,
    { credentials: "include", server: false, lazy: true }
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
