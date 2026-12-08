<script setup lang="ts">
import { formatStorefrontOrderStatus } from "@/enumerators/order"

type OrderStatusSource = {
    status?: string | null
    payment_status?: string | null
    fulfillment_status?: string | null
}

// The order status pill used in the account; same colours as the public order tracker (rose when canceled).
const { order } = defineProps<{ order: OrderStatusSource }>()

const label = computed<string>(() => formatStorefrontOrderStatus(order))
const isCanceled = computed<boolean>(() => order.status === "canceled" || order.fulfillment_status === "canceled")
</script>

<template>
    <span
        class="inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap"
        :class="isCanceled ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-900'"
    >
        {{ label }}
    </span>
</template>
