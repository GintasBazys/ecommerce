<script setup lang="ts">
import type { BigNumberValue } from "@medusajs/types"
import type { CheckoutCart } from "~/types/checkout"

import TaxedLinePrice from "~/components/Cart/TaxedLinePrice.vue"
import { getGiftCardTotal, getStoreCreditTotal } from "~/utils/cartCredits"
import { getCartLineAmounts } from "~/utils/cartLineAmounts"
import { DEFAULT_CURENCY } from "~/utils/consts"
import { formatPrice } from "~/utils/formatPrice"

// The checkout's order summary. `collapsible` renders the mobile version: a toggle row with the total
// that opens the same lines and totals.
const props = defineProps<{
    cart: CheckoutCart
    collapsible?: boolean
}>()

const isOpen = shallowRef<boolean>(false)
const panelId = useId()

const lineItems = computed(() => props.cart.items ?? [])
const currencyCode = computed<string>(() => props.cart.currency_code ?? DEFAULT_CURENCY)
const itemCount = computed<number>(() => lineItems.value.reduce((sum, item) => sum + Number(item.quantity), 0))
const itemLabel = computed<string>(() => `${itemCount.value} ${itemCount.value === 1 ? "item" : "items"}`)
const discountTotal = computed<number>(() => Number(props.cart.discount_total || 0))
const hasShippingMethod = computed<boolean>(() => Boolean(props.cart.shipping_methods?.length))
const giftCardTotal = computed<number>(() => getGiftCardTotal(props.cart))
const storeCreditTotal = computed<number>(() => getStoreCreditTotal(props.cart))

function price(amount: BigNumberValue | null | undefined): string {
    return formatPrice(Number(amount || 0), currencyCode.value)
}
</script>

<template>
    <section class="rounded-2xl border border-slate-200 bg-white" aria-label="Order summary">
        <button
            v-if="collapsible"
            type="button"
            class="flex w-full items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden"
            :aria-expanded="isOpen ? 'true' : 'false'"
            :aria-controls="panelId"
            @click="isOpen = !isOpen"
        >
            <span class="flex items-center gap-2 text-sm font-semibold text-slate-950">
                {{ isOpen ? "Hide order summary" : "Show order summary" }}
                <span class="font-normal text-slate-500">({{ itemLabel }})</span>
                <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4 text-slate-500 transition-transform" :class="isOpen ? 'rotate-180' : ''" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path d="m5 7.5 5 5 5-5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
            </span>
            <strong class="text-base font-bold text-slate-950" aria-live="polite">{{ price(cart.total) }}</strong>
        </button>
        <h2 v-else class="px-5 pt-5 text-lg font-bold text-slate-950 sm:px-6 sm:pt-6">Order summary</h2>

        <div v-show="!collapsible || isOpen" :id="panelId" class="px-5 pb-5 sm:px-6 sm:pb-6" :class="collapsible ? 'border-t border-slate-200 pt-4' : 'pt-4'">
            <ul class="-mt-2 grid max-h-80 gap-4 overflow-y-auto pt-2 pr-2">
                <li v-for="item in lineItems" :key="item.id" class="flex items-start gap-3">
                    <div class="relative shrink-0">
                        <img
                            :src="item.thumbnail || '/images/placeholder.png'"
                            alt=""
                            width="64"
                            height="64"
                            class="h-16 w-16 rounded-xl border border-slate-200 bg-slate-50 object-cover"
                            loading="lazy"
                        />
                        <span
                            class="absolute -top-2 -right-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-slate-700 px-1.5 text-xs font-bold text-white"
                            aria-hidden="true"
                        >
                            {{ item.quantity }}
                        </span>
                    </div>
                    <div class="min-w-0 flex-1 text-sm">
                        <p class="line-clamp-2 font-semibold text-slate-950">{{ item.product_title }}</p>
                        <p v-if="item.variant_title" class="text-slate-600">{{ item.variant_title }}</p>
                        <p class="sr-only">Quantity {{ item.quantity }}</p>
                    </div>
                    <div class="shrink-0 text-sm text-slate-950">
                        <TaxedLinePrice
                            v-bind="getCartLineAmounts(item)"
                            :currency-code="currencyCode"
                            :show-tax-label="false"
                        />
                    </div>
                </li>
            </ul>

            <dl class="mt-5 grid gap-2.5 border-t border-slate-200 pt-4 text-sm">
                <div class="flex items-center justify-between gap-3">
                    <dt class="text-slate-600">Subtotal</dt>
                    <dd class="font-semibold text-slate-950">{{ price(cart.subtotal) }}</dd>
                </div>
                <div v-if="discountTotal > 0" class="flex items-center justify-between gap-3">
                    <dt class="text-slate-600">Discount</dt>
                    <dd class="font-semibold text-emerald-700">−{{ price(discountTotal) }}</dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                    <dt class="text-slate-600">Shipping</dt>
                    <dd v-if="hasShippingMethod" class="font-semibold text-slate-950">{{ price(cart.shipping_total) }}</dd>
                    <dd v-else class="text-slate-600">Calculated at the next step</dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                    <dt class="text-slate-600">Tax</dt>
                    <dd class="font-semibold text-slate-950">{{ price(cart.tax_total) }}</dd>
                </div>
                <div v-if="giftCardTotal > 0" class="flex items-center justify-between gap-3">
                    <dt class="text-slate-600">Gift cards</dt>
                    <dd class="font-semibold text-emerald-700">−{{ price(giftCardTotal) }}</dd>
                </div>
                <div v-if="storeCreditTotal > 0" class="flex items-center justify-between gap-3">
                    <dt class="text-slate-600">Store credit</dt>
                    <dd class="font-semibold text-emerald-700">−{{ price(storeCreditTotal) }}</dd>
                </div>
                <div class="mt-1.5 flex items-center justify-between gap-3 border-t border-slate-200 pt-3.5" aria-live="polite" aria-atomic="true">
                    <dt class="text-base font-bold text-slate-950">Total</dt>
                    <dd class="text-xl font-bold text-slate-950">{{ price(cart.total) }}</dd>
                </div>
            </dl>
        </div>
    </section>
</template>
