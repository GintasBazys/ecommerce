<script setup lang="ts">
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { PromotionSummary } from "~/types/checkout"

import CartGiftCards from "~/components/Cart/CartGiftCards.vue"
import CartLineItem from "~/components/Cart/CartLineItem.vue"
import CartSummary from "~/components/Cart/CartSummary.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import PageHeader from "~/components/Shared/PageHeader.vue"
import { useCartLineEditing } from "~/composables/cart/useCartLineEditing"
import { getGiftCardCodes, getGiftCardTotal, getStoreCreditTotal } from "~/utils/cartCredits"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"
import { formatPrice } from "~/utils/formatPrice"

definePageMeta({ layout: "checkout" })

useHead({
    title: "Cart | Medusa Commerce",
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

const cartStore = useCartStore()
const { recoveryMessage } = storeToRefs(cartStore)
const { loadCart, clearRecoveryMessage } = cartStore
const lines = useCartLineEditing()
const { cart, items, currencyCode, itemCount, actionError, hasPendingChanges } = lines

const isCartLoading = ref<boolean>(!cart.value)
const isApplyingCoupon = ref<boolean>(false)
const couponCode = ref<string>("")
const couponError = ref<string | null>(null)

const breadcrumbItems: BreadcrumbItem[] = [{ label: "Home", to: "/" }, { label: "Shopping cart" }]

const hasCartItems = computed<boolean>(() => items.value.length > 0)
const pageTitle = computed<string>(() =>
    hasCartItems.value ? `Shopping cart (${itemCount.value} ${itemCount.value === 1 ? "item" : "items"})` : "Shopping cart"
)

const shippingAmount = computed<number>(() => Number(cart.value?.shipping_total || 0))
const discountAmount = computed<number>(() => Number(cart.value?.discount_total || 0))
// Shipping is chosen at checkout, so it is left out of the cart total.
const totalAmount = computed<number>(() => Math.max(0, Number(cart.value?.total || 0) - shippingAmount.value))
const displaySubtotal = computed<string>(() => formatPrice(Number(cart.value?.subtotal || 0), currencyCode.value))
const displayDiscount = computed<string | null>(() => (discountAmount.value > 0 ? formatPrice(discountAmount.value, currencyCode.value) : null))
const displayTax = computed<string>(() => formatPrice(Number(cart.value?.tax_total || 0), currencyCode.value))
const giftCardCodes = computed<string[]>(() => getGiftCardCodes(cart.value))
const giftCardAmount = computed<number>(() => getGiftCardTotal(cart.value))
const displayGiftCards = computed<string | null>(() => (giftCardAmount.value > 0 ? formatPrice(giftCardAmount.value, currencyCode.value) : null))
// Store credit is applied at checkout; it shows here when the shopper comes back to the cart.
const storeCreditAmount = computed<number>(() => getStoreCreditTotal(cart.value))
const displayStoreCredit = computed<string | null>(() =>
    storeCreditAmount.value > 0 ? formatPrice(storeCreditAmount.value, currencyCode.value) : null
)
const displayTotal = computed<string>(() => formatPrice(totalAmount.value, currencyCode.value))

// Gift cards or store credit may pay for the whole order: checkout then skips the card payment.
const isPaidByGiftCards = computed<boolean>(() => giftCardAmount.value + storeCreditAmount.value > 0 && totalAmount.value <= 0)
const isCheckoutDisabled = computed<boolean>(
    () => !hasCartItems.value || hasPendingChanges.value || (totalAmount.value <= 0 && !isPaidByGiftCards.value)
)
const checkoutHint = computed<string | null>(() => {
    if (hasPendingChanges.value) {
        return "Saving your cart..."
    }

    if (!hasCartItems.value || totalAmount.value > 0 || isPaidByGiftCards.value) {
        return null
    }

    return "Your cart total must be greater than zero."
})
const isCouponDisabled = computed<boolean>(() => hasPendingChanges.value || isApplyingCoupon.value || !couponCode.value.trim())

onMounted(async () => {
    if (!cart.value) {
        await loadCart()
    }
    isCartLoading.value = false
})

async function applyCoupon(): Promise<void> {
    const promoCode = couponCode.value.trim()

    if (!cart.value?.id || isCouponDisabled.value) {
        return
    }

    isApplyingCoupon.value = true
    couponError.value = null
    try {
        await $fetch("/api/cart/apply-promotion", {
            method: "POST",
            body: { cartId: cart.value.id, promoCode }
        })
        await loadCart()
        couponCode.value = ""
    } catch (err) {
        console.error("Coupon application error:", err)
        couponError.value = "Could not apply this promo code. Check the code and try again."
    } finally {
        isApplyingCoupon.value = false
    }
}

async function removePromotion(promoCode: string): Promise<void> {
    if (!cart.value?.id) {
        return
    }

    try {
        await $fetch("/api/cart/remove-promotion", {
            method: "DELETE",
            body: { cartId: cart.value.id, promo_codes: [promoCode] }
        })
        await loadCart()
        couponError.value = null
    } catch (err) {
        console.error("Failed to remove promotion:", err)
        couponError.value = "Could not remove this promotion. Please try again."
    }
}

function getPromotionValue(promo: PromotionSummary): string {
    return formatPrice(Number(promo.application_method?.value ?? 0), currencyCode.value)
}
</script>

<template>
    <main class="bg-slate-50 pb-16">
        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <AppBreadcrumbs :items="breadcrumbItems" class="mb-5" />
            <PageHeader :title="pageTitle" />

            <div class="mb-5 grid gap-3 empty:hidden">
                <AlertMessage v-if="recoveryMessage" tone="warning" dismissible dismiss-label="Dismiss cart message" @dismiss="clearRecoveryMessage">
                    {{ recoveryMessage }}
                </AlertMessage>
                <AlertMessage v-if="actionError" dismissible @dismiss="lines.clearActionError">{{ actionError }}</AlertMessage>
            </div>

            <div v-if="isCartLoading" class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_24rem]" role="status">
                <span class="sr-only">Loading your cart...</span>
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
                <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-label="Cart items">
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
                        <NuxtLink
                            :to="ALL_PRODUCTS_URL_HANDLE"
                            class="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-950 underline-offset-2 hover:underline"
                        >
                            <span aria-hidden="true">←</span> Continue shopping
                        </NuxtLink>
                    </div>
                </section>

                <aside>
                    <CartSummary
                        v-model:coupon-code="couponCode"
                        :subtotal="displaySubtotal"
                        :discount="displayDiscount"
                        :gift-cards="displayGiftCards"
                        :store-credit="displayStoreCredit"
                        :tax="displayTax"
                        :total="displayTotal"
                        :is-saving="hasPendingChanges"
                        :is-checkout-disabled="isCheckoutDisabled"
                        :checkout-hint="checkoutHint"
                        :is-applying-coupon="isApplyingCoupon"
                        :is-coupon-disabled="isCouponDisabled"
                        :coupon-error="couponError"
                        :promotions="cart?.promotions || []"
                        :promotion-value="getPromotionValue"
                        @submit="applyCoupon"
                        @remove-promotion="removePromotion"
                    >
                        <CartGiftCards :cart-id="cart?.id ?? null" :codes="giftCardCodes" :disabled="hasPendingChanges" />
                    </CartSummary>
                </aside>
            </div>

            <section v-else class="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8" aria-labelledby="empty-cart-title">
                <h2 id="empty-cart-title" class="text-xl font-bold text-slate-950">Your cart is empty</h2>
                <p class="mt-2 text-sm leading-6 text-slate-600">Products you add to your cart will appear here.</p>
                <NuxtLink :to="ALL_PRODUCTS_URL_HANDLE" class="ui-btn-accent mt-5 px-6">Browse products</NuxtLink>
            </section>
        </div>
    </main>
</template>
