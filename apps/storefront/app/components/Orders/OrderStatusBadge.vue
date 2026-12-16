<script setup lang="ts">
import { formatPaymentStatus, formatStorefrontOrderStatus, PAYMENT_STATUS } from "@/enumerators/order"

const { t } = useI18n()

type OrderStatusSource = {
    status?: string | null
    payment_status?: string | null
    fulfillment_status?: string | null
}

// The order status pill used in the account; same colours as the public order tracker (rose when canceled).
const { order } = defineProps<{ order: OrderStatusSource }>()

const label = computed<string>(() => formatStorefrontOrderStatus(order, t))
const isCanceled = computed<boolean>(() => order.status === "canceled" || order.fulfillment_status === "canceled")
// A refund is shown next to the delivery status, as in the admin.
const refundLabel = computed<string>(() =>
    order.payment_status === PAYMENT_STATUS.refunded || order.payment_status === PAYMENT_STATUS.partially_refunded
        ? formatPaymentStatus(order.payment_status, t)
        : ""
)
</script>

<template>
    <span class="inline-flex flex-wrap items-center gap-2">
        <span
            class="inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap"
            :class="isCanceled ? 'bg-danger-50 text-danger-700' : 'bg-accent-50 text-accent-900'"
        >
            {{ label }}
        </span>
        <span
            v-if="refundLabel"
            class="inline-flex items-center rounded-full bg-success-50 px-3 py-1 text-sm font-semibold whitespace-nowrap text-success-800"
        >
            {{ refundLabel }}
        </span>
    </span>
</template>
