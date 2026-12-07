<script setup lang="ts">
import type { CartLineItemDTO } from "@medusajs/types"

import TaxedLinePrice from "~/components/Cart/TaxedLinePrice.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import QuantityStepper from "~/components/Shared/QuantityStepper.vue"
import { productPagePath } from "~/utils/consts"
import { formatPrice } from "~/utils/formatPrice"

// One cart line as a compact row: image, title and option, unit price, quantity, line total and remove.
// Used by the cart page and the cart drawer (`compact` drops the unit price and uses a smaller image).
const props = defineProps<{
    item: CartLineItemDTO
    quantity: number
    amountWithTax: number
    amountWithoutTax: number
    currencyCode: string
    saving?: boolean
    compact?: boolean
}>()

const emit = defineEmits<{
    "update:quantity": [value: number]
    remove: []
}>()

const title = computed<string>(() => props.item.product_title || props.item.title || "Product")
const productUrl = computed<string | null>(() => (props.item.product_handle ? productPagePath(props.item.product_handle) : null))
// Single-variant products are named "Default variant" in Medusa; that is not worth showing.
const variantTitle = computed<string>(() => {
    const value = props.item.variant_title?.trim() ?? ""
    return /^default( variant)?$/i.test(value) ? "" : value
})
const unitPrice = computed<string>(() => formatPrice(props.amountWithTax / Math.max(props.quantity, 1), props.currencyCode))
</script>

<template>
    <li class="flex gap-3 py-4 first:pt-0 last:pb-0 sm:gap-4">
        <div
            class="shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
            :class="compact ? 'h-20 w-20' : 'h-20 w-20 sm:h-24 sm:w-24'"
        >
            <NuxtImage
                :src="item.thumbnail || '/images/placeholder.png'"
                alt=""
                :width="192"
                :height="192"
                sizes="80px sm:96px"
                loading="lazy"
                class="aspect-square h-full w-full object-cover"
            />
        </div>

        <div class="grid min-w-0 flex-1 content-between gap-3">
            <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                    <NuxtLink
                        v-if="productUrl"
                        :to="productUrl"
                        class="line-clamp-2 text-sm leading-5 font-semibold text-slate-950 hover:underline focus-visible:rounded focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden sm:text-base sm:leading-6"
                    >
                        {{ title }}
                    </NuxtLink>
                    <p v-else class="line-clamp-2 text-sm leading-5 font-semibold text-slate-950 sm:text-base sm:leading-6">{{ title }}</p>
                    <p v-if="variantTitle" class="mt-0.5 text-sm text-slate-600">{{ variantTitle }}</p>
                    <p v-if="!compact" class="mt-0.5 text-sm text-slate-500">{{ unitPrice }} each</p>
                </div>

                <div class="shrink-0 text-right text-sm text-slate-950 sm:text-base" aria-live="polite" aria-atomic="true">
                    <span class="sr-only">Line total for {{ title }}: </span>
                    <TaxedLinePrice :amount-with-tax="amountWithTax" :amount-without-tax="amountWithoutTax" :currency-code="currencyCode" />
                </div>
            </div>

            <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-3">
                    <QuantityStepper
                        :model-value="quantity"
                        :label="title"
                        size="sm"
                        @update:model-value="emit('update:quantity', $event)"
                    />
                    <span v-if="saving" class="text-xs text-slate-500" role="status">Saving…</span>
                </div>

                <button
                    type="button"
                    class="inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 focus-visible:ring-2 focus-visible:ring-rose-200 focus-visible:outline-hidden"
                    :aria-label="`Remove ${title} from cart`"
                    @click="emit('remove')"
                >
                    <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                        <path d="M4 7h16M9 7V5h6v2m-7 3v7m4-7v7m4-7v7M6 7l1 12h10l1-12" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                    <span :class="compact ? 'sr-only' : 'hidden sm:inline'">Remove</span>
                </button>
            </div>
        </div>
    </li>
</template>
