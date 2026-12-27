<script setup lang="ts">
import type { BigNumberValue } from "@medusajs/types"
import type { CheckoutCart } from "~/types/checkout"
import type { CreditRow } from "~/utils/cartCredits"

import CartGiftCards from "~/components/Cart/CartGiftCards.vue"
import CartPromoCodes from "~/components/Cart/CartPromoCodes.vue"
import TaxedLinePrice from "~/components/Cart/TaxedLinePrice.vue"
import { getCreditRows, getGiftCardCodes } from "~/utils/cartCredits"
import { getCartLineAmounts } from "~/utils/cartLineAmounts"
import { DEFAULT_CURENCY } from "~/utils/consts"
import { formatPrice } from "~/utils/formatPrice"

const { t } = useI18n()

// The checkout's order summary, with the promo code and gift card fields for shoppers who skip the cart
// page. `collapsible` renders the mobile version: a toggle row with the total that opens the same lines,
// totals and fields. `disabled` locks the fields while the order is being placed.
const props = defineProps<{
    cart: CheckoutCart
    collapsible?: boolean
    disabled?: boolean
}>()

const isOpen = shallowRef<boolean>(false)
const panelId = useId()

const lineItems = computed(() => props.cart.items ?? [])
const currencyCode = computed<string>(() => props.cart.currency_code ?? DEFAULT_CURENCY)
const itemCount = computed<number>(() => lineItems.value.reduce((sum, item) => sum + Number(item.quantity), 0))
const itemLabel = computed<string>(() => t("checkout.summary.items", itemCount.value))
const discountTotal = computed<number>(() => Number(props.cart.discount_total || 0))
const hasShippingMethod = computed<boolean>(() => Boolean(props.cart.shipping_methods?.length))
const creditRows = computed<CreditRow[]>(() => getCreditRows(props.cart))
const giftCardCodes = computed<string[]>(() => getGiftCardCodes(props.cart))

function price(amount: BigNumberValue | null | undefined): string {
    return formatPrice(Number(amount || 0), currencyCode.value)
}
</script>

<template>
    <section class="rounded-2xl border border-slate-200 bg-white" :aria-label="$t('cart.summary')">
        <button
            v-if="collapsible"
            type="button"
            class="flex w-full items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
            :aria-expanded="isOpen ? 'true' : 'false'"
            :aria-controls="panelId"
            @click="isOpen = !isOpen"
        >
            <span class="flex items-center gap-2 text-sm font-semibold text-ink-primary">
                {{ isOpen ? $t("checkout.summary.hide") : $t("checkout.summary.show") }}
                <span class="font-normal text-ink-subtle">({{ itemLabel }})</span>
                <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4 text-ink-subtle transition-transform" :class="isOpen ? 'rotate-180' : ''" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path d="m5 7.5 5 5 5-5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
            </span>
            <strong class="text-base font-bold text-ink-primary" aria-live="polite">{{ price(cart.total) }}</strong>
        </button>
        <h2 v-else class="px-5 pt-5 text-lg font-bold text-ink-primary sm:px-6 sm:pt-6">{{ $t("cart.summary") }}</h2>

        <div v-show="!collapsible || isOpen" :id="panelId" class="px-5 pb-5 sm:px-6 sm:pb-6" :class="collapsible ? 'border-t border-slate-200 pt-4' : 'pt-4'">
            <ul class="-mt-2 grid max-h-80 gap-4 overflow-y-auto pt-2 pr-2">
                <li v-for="item in lineItems" :key="item.id" class="flex items-start gap-3">
                    <div class="relative shrink-0">
                        <img
                            :src="item.thumbnail || '/images/placeholder.png'"
                            alt=""
                            width="64"
                            height="64"
                            class="h-16 w-16 rounded-xl border border-slate-200 bg-surface-soft object-cover"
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
                        <p class="line-clamp-2 font-semibold text-ink-primary">{{ item.product_title }}</p>
                        <p v-if="item.variant_title" class="text-ink-muted">{{ item.variant_title }}</p>
                        <p class="sr-only">{{ $t("checkout.summary.quantity", { quantity: item.quantity }) }}</p>
                    </div>
                    <div class="shrink-0 text-sm text-ink-primary">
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
                    <dt class="text-ink-muted">{{ $t("cart.subtotal") }}</dt>
                    <dd class="font-semibold text-ink-primary">{{ price(cart.original_item_total) }}</dd>
                </div>
                <div v-if="discountTotal > 0" class="flex items-center justify-between gap-3">
                    <dt class="text-ink-muted">{{ $t("cart.discount") }}</dt>
                    <dd class="font-semibold text-success-700">−{{ price(discountTotal) }}</dd>
                </div>
                <div class="flex items-center justify-between gap-3">
                    <dt class="text-ink-muted">{{ $t("cart.shipping") }}</dt>
                    <!-- Before its discount, which the discount row includes. -->
                    <dd v-if="hasShippingMethod" class="font-semibold text-ink-primary">{{ price(cart.original_shipping_total) }}</dd>
                    <dd v-else class="text-ink-muted">{{ $t("checkout.summary.shippingNext") }}</dd>
                </div>
                <div v-for="row in creditRows" :key="row.labelKey" class="flex items-center justify-between gap-3">
                    <dt class="text-ink-muted">{{ $t(row.labelKey) }}</dt>
                    <dd class="font-semibold text-success-700">−{{ price(row.amount) }}</dd>
                </div>
                <div class="mt-1.5 flex items-center justify-between gap-3 border-t border-slate-200 pt-3.5" aria-live="polite" aria-atomic="true">
                    <dt class="text-base font-bold text-ink-primary">{{ $t("cart.total") }}</dt>
                    <dd class="text-xl font-bold text-ink-primary">{{ price(cart.total) }}</dd>
                </div>
            </dl>
            <p class="mt-1 text-right text-xs text-ink-subtle">{{ $t("product.inclTax", { tax: price(cart.tax_total) }) }}</p>

            <CartPromoCodes :cart-id="cart.id" :promotions="cart.promotions ?? []" :currency-code="currencyCode" :disabled="disabled" />
            <CartGiftCards :cart-id="cart.id" :codes="giftCardCodes" :disabled="disabled" />
        </div>
    </section>
</template>
