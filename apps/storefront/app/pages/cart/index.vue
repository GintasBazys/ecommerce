<script setup lang="ts">
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { CreditRow } from "~/utils/cartCredits"

import CartGiftCards from "~/components/Cart/CartGiftCards.vue"
import CartLineItem from "~/components/Cart/CartLineItem.vue"
import CartPromoCodes from "~/components/Cart/CartPromoCodes.vue"
import CartSummary from "~/components/Cart/CartSummary.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import PageHeader from "~/components/Shared/PageHeader.vue"
import { useCartLineEditing } from "~/composables/cart/useCartLineEditing"
import { getCreditRows, getGiftCardCodes } from "~/utils/cartCredits"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"
import { formatPrice } from "~/utils/formatPrice"

const { t } = useI18n()

definePageMeta({ layout: "checkout" })

useHead({
    title: `${t("nav.cart")} | Medusa Commerce`,
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

const cartStore = useCartStore()
const { recoveryMessage } = storeToRefs(cartStore)
const { loadCart, clearRecoveryMessage } = cartStore
const lines = useCartLineEditing()
const { cart, items, currencyCode, itemCount, actionError, hasPendingChanges } = lines

const isCartLoading = ref<boolean>(!cart.value)

const breadcrumbItems: BreadcrumbItem[] = [{ label: t("nav.home"), to: "/" }, { label: t("cart.title") }]

const hasCartItems = computed<boolean>(() => items.value.length > 0)
const pageTitle = computed<string>(() =>
    hasCartItems.value ? t("cart.titleWithCount", itemCount.value) : t("cart.title")
)

const shippingAmount = computed<number>(() => Number(cart.value?.shipping_total || 0))
const discountAmount = computed<number>(() => Number(cart.value?.discount_total || 0))
// Shipping is chosen at checkout, so it is left out of the cart total.
const totalAmount = computed<number>(() => Math.max(0, Number(cart.value?.total || 0) - shippingAmount.value))
// Amounts include tax, like the line prices: the subtotal is the items before discounts, and the tax note
// covers the items only because shipping is left out until checkout.
const displaySubtotal = computed<string>(() => formatPrice(Number(cart.value?.original_item_total || 0), currencyCode.value))
const displayDiscount = computed<string | null>(() => (discountAmount.value > 0 ? formatPrice(discountAmount.value, currencyCode.value) : null))
const displayTax = computed<string>(() => formatPrice(Number(cart.value?.item_tax_total || 0), currencyCode.value))
const giftCardCodes = computed<string[]>(() => getGiftCardCodes(cart.value))
// Gift cards, and store credit applied at checkout when the shopper comes back to the cart.
const creditRows = computed<CreditRow[]>(() => getCreditRows(cart.value))
const displayCredits = computed<{ label: string; value: string }[]>(() =>
    creditRows.value.map(({ kind, amount }) => ({ label: t(`cart.credits.${kind}`), value: formatPrice(amount, currencyCode.value) }))
)
const displayTotal = computed<string>(() => formatPrice(totalAmount.value, currencyCode.value))

// A zero total is payable only when gift cards or store credit cover it: checkout then skips the card payment.
const isTotalPayable = computed<boolean>(() => totalAmount.value > 0 || creditRows.value.length > 0)
const isCheckoutDisabled = computed<boolean>(() => !hasCartItems.value || hasPendingChanges.value || !isTotalPayable.value)
const checkoutHint = computed<string | null>(() => {
    if (hasPendingChanges.value) {
        return t("cart.savingYourCart")
    }

    return hasCartItems.value && !isTotalPayable.value ? t("cart.totalZero") : null
})

onMounted(async () => {
    if (!cart.value) {
        await loadCart()
    }
    isCartLoading.value = false
})

</script>

<template>
    <div class="bg-surface-soft pb-16">
        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <AppBreadcrumbs :items="breadcrumbItems" class="mb-5" />
            <PageHeader :title="pageTitle" />

            <div class="mb-5 grid gap-3 empty:hidden">
                <AlertMessage v-if="recoveryMessage" tone="warning" dismissible :dismiss-label="$t('cart.dismissMessage')" @dismiss="clearRecoveryMessage">
                    {{ recoveryMessage }}
                </AlertMessage>
                <AlertMessage v-if="actionError" dismissible @dismiss="lines.clearActionError">{{ actionError }}</AlertMessage>
            </div>

            <div v-if="isCartLoading" class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_24rem]" role="status">
                <span class="sr-only">{{ $t("cart.loading") }}</span>
                <div class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-hidden="true">
                    <div v-for="row in 2" :key="row" class="flex gap-4 py-4 first:pt-0 last:pb-0">
                        <div class="h-20 w-20 shrink-0 animate-pulse rounded-xl bg-slate-200 sm:h-24 sm:w-24"></div>
                        <div class="grid flex-1 content-start gap-2">
                            <div class="h-4 w-2/3 animate-pulse rounded bg-slate-200"></div>
                            <div class="h-4 w-1/3 animate-pulse rounded bg-slate-200"></div>
                            <div class="mt-3 h-10 w-32 animate-pulse rounded-lg bg-slate-200"></div>
                        </div>
                    </div>
                </div>
                <div class="h-72 animate-pulse rounded-2xl border border-slate-200 bg-white" aria-hidden="true"></div>
            </div>

            <div v-else-if="hasCartItems" class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_24rem]">
                <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" :aria-label="$t('cart.items')">
                    <ul class="divide-y divide-slate-200">
                        <CartLineItem
                            v-for="item in items"
                            :key="item.id"
                            :item="item"
                            :quantity="lines.getQuantity(item)"
                            :currency-code="currencyCode"
                            :saving="lines.isItemSaving(item.id)"
                            @update:quantity="lines.setQuantity(item, $event)"
                            @remove="lines.removeItem(item.id)"
                        />
                    </ul>

                    <div class="mt-5 border-t border-slate-200 pt-4">
                        <NuxtLinkLocale
                            :to="ALL_PRODUCTS_URL_HANDLE"
                            class="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-primary underline-offset-2 hover:underline"
                        >
                            <span aria-hidden="true">←</span> {{ $t("cart.continue") }}
                        </NuxtLinkLocale>
                    </div>
                </section>

                <aside>
                    <CartSummary
                        :subtotal="displaySubtotal"
                        :discount="displayDiscount"
                        :credits="displayCredits"
                        :tax="displayTax"
                        :total="displayTotal"
                        :is-saving="hasPendingChanges"
                        :is-checkout-disabled="isCheckoutDisabled"
                        :checkout-hint="checkoutHint"
                    >
                        <CartPromoCodes :cart-id="cart?.id ?? null" :promotions="cart?.promotions || []" :currency-code="currencyCode" :disabled="hasPendingChanges" />
                        <CartGiftCards :cart-id="cart?.id ?? null" :codes="giftCardCodes" :disabled="hasPendingChanges" />
                    </CartSummary>
                </aside>
            </div>

            <section v-else class="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8" aria-labelledby="empty-cart-title">
                <h2 id="empty-cart-title" class="text-xl font-bold text-ink-primary">{{ $t("cart.emptyTitle") }}</h2>
                <p class="mt-2 text-sm leading-6 text-ink-muted">{{ $t("cart.emptyText") }}</p>
                <NuxtLinkLocale :to="ALL_PRODUCTS_URL_HANDLE" class="ui-btn-accent mt-5 px-6">{{ $t("search.browse") }}</NuxtLinkLocale>
            </section>
        </div>
    </div>
</template>
