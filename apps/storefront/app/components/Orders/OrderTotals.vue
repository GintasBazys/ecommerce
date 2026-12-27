<script setup lang="ts">
import type { OrderDTO } from "@medusajs/types"

import { formatPrice } from "~/utils/formatPrice"
import { getOrderSummary } from "~/utils/orderSummary"

// A placed order's totals with tax included. The slot takes rows for below the total, such as what was paid or refunded.
const { order, currencyCode } = defineProps<{
    order: OrderDTO
    currencyCode: string
}>()

const summary = computed<ReturnType<typeof getOrderSummary>>(() => getOrderSummary(order))

function price(amount: number): string {
    return formatPrice(amount, currencyCode)
}
</script>

<template>
    <dl class="mt-4 grid gap-2.5 text-sm">
        <div v-for="row in summary.rows" :key="row.labelKey" class="flex items-center justify-between gap-3">
            <dt class="text-ink-muted">{{ $t(row.labelKey) }}</dt>
            <dd v-if="row.amount < 0" class="font-semibold text-success-700">−{{ price(-row.amount) }}</dd>
            <dd v-else class="font-semibold text-ink-primary">{{ price(row.amount) }}</dd>
        </div>
        <div class="mt-1.5 flex justify-between gap-3 border-t border-slate-200 pt-3.5">
            <dt class="text-base font-bold text-ink-primary">{{ $t("cart.total") }}</dt>
            <dd class="text-right text-xl font-bold text-ink-primary">
                {{ price(summary.total) }}
                <span class="block text-xs font-normal text-ink-subtle">{{ $t("product.inclTax", { tax: price(summary.tax) }) }}</span>
            </dd>
        </div>
        <slot />
    </dl>
</template>
