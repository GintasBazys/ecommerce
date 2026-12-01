<script setup lang="ts">
import type { CartLineItemDTO } from "@medusajs/types"
import type { PricedCartLineItem } from "~/types/checkout"

import CartHero from "~/components/Cart/CartHero.vue"
import CartLineItem from "~/components/Cart/CartLineItem.vue"
import CartSummary from "~/components/Cart/CartSummary.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { ALL_PRODUCTS_URL_HANDLE, DEFAULT_CURENCY } from "~/utils/consts"
import { debounce } from "~/utils/debounce"
import { formatPrice } from "~/utils/formatPrice"

definePageMeta({ layout: "checkout" })

useHead({
    title: "Cart | Medusa Commerce",
    meta: [{ name: "robots", content: "noindex,nofollow" }]
})

const cartStore = useCartStore()
const { cart, recoveryMessage } = storeToRefs(cartStore)
const { removeLineItem, updateLineItem, loadCart, clearRecoveryMessage } = cartStore
const { localizedPath } = useLocalizedPath()
const qtyMap = reactive<Record<string, number>>({})
const updating = reactive<Record<string, boolean>>({})
const isApplyingCoupon = ref<boolean>(false)
const isCartLoading = ref<boolean>(true)
const couponCode = ref<string>("")
const cartActionError = ref<string | null>(null)
const couponError = ref<string | null>(null)
const allProductsPath = computed<string>(() => localizedPath(ALL_PRODUCTS_URL_HANDLE))

watch(
    cart,
    (newCart) => {
        const nextItemIds = new Set((newCart?.items ?? []).map((item) => item.id))

        Object.keys(qtyMap).forEach((itemId) => {
            if (!nextItemIds.has(itemId)) {
                Reflect.deleteProperty(qtyMap, itemId)
            }
        })

        Object.keys(updating).forEach((itemId) => {
            if (!nextItemIds.has(itemId)) {
                Reflect.deleteProperty(updating, itemId)
            }
        })

        newCart?.items?.forEach((item: CartLineItemDTO) => {
            qtyMap[item.id] = Number(item.quantity)
            if (updating[item.id] === undefined) {
                updating[item.id] = false
            }
        })
    },
    { immediate: true }
)

const originalQtys = computed<Record<string, number>>(() => {
    const map: Record<string, number> = {}
    cart.value?.items?.forEach((item) => {
        map[item.id] = Number(item.quantity)
    })
    return map
})

const isCartDirty = computed<boolean>(() => Object.entries(qtyMap).some(([id, qty]) => qty !== originalQtys.value[id]))
const hasCartItems = computed<boolean>(() => Boolean(cart.value?.items?.length))
const isUpdatingCart = computed<boolean>(() => Object.values(updating).some(Boolean))
const trimmedCouponCode = computed<string>(() => couponCode.value.trim())
const displayShippingAmount = computed<number>(() => (hasCartItems.value ? Number(cart.value?.shipping_total || 0) : 0))
const displaySubtotalAmount = computed<number>(() => (hasCartItems.value ? Number(cart.value?.subtotal || 0) : 0))
const displayTaxAmount = computed<number>(() => (hasCartItems.value ? Number(cart.value?.tax_total || 0) : 0))
const displayTotalAmount = computed<number>(() =>
    Math.max(0, hasCartItems.value ? Number(cart.value?.total || 0) - displayShippingAmount.value : 0)
)
const isCheckoutDisabled = computed<boolean>(() => !hasCartItems.value || isCartDirty.value || displayTotalAmount.value <= 0)
const isCouponDisabled = computed<boolean>(
    () => !hasCartItems.value || isCartDirty.value || isApplyingCoupon.value || !trimmedCouponCode.value
)
const currencyCode = computed<string>(() => cart.value?.currency_code ?? DEFAULT_CURENCY)
const cartItemCount = computed<number>(() => (cart.value?.items ?? []).reduce((total, item) => total + Number(item.quantity || 0), 0))
const appliedPromotionCount = computed<number>(() => cart.value?.promotions?.length ?? 0)
const displaySubtotal = computed<string>(() => formatPrice(displaySubtotalAmount.value, currencyCode.value))
const displayTax = computed<string>(() => formatPrice(displayTaxAmount.value, currencyCode.value))
const displayTotal = computed<string>(() => formatPrice(displayTotalAmount.value, currencyCode.value))
const couponHint = computed<string>(() => {
    if (!hasCartItems.value) {
        return "Add an item to your cart to unlock promo codes."
    }

    if (isCartDirty.value) {
        return "Save your cart updates before applying a code."
    }

    if (!trimmedCouponCode.value) {
        return "Enter a promo code to apply it."
    }

    return "Promo codes apply to your current saved cart."
})

const debouncedQtyUpdate = debounce((id: string, value: number, max: number) => {
    qtyMap[id] = Math.max(1, Math.min(value, max))
}, 300)

function onQuantityInput(item: CartLineItemDTO, event: Event): void {
    const value = event.target instanceof HTMLInputElement ? Number(event.target.value) : Number(item.quantity)
    debouncedQtyUpdate(item.id, value, item.stocked_quantity ?? Infinity)
}

async function removeItem(lineItemId: string): Promise<void> {
    if (!cart.value?.id) {
        throw new Error("No active cart found")
    }

    cartActionError.value = null

    try {
        await removeLineItem(lineItemId)
    } catch (err) {
        console.error("Failed to remove item:", err)
        cartActionError.value = "Could not remove this item. Please try again."
    }
}

function decrementQty(itemId: string): void {
    const current = qtyMap[itemId] ?? 0
    if (current > 1) {
        qtyMap[itemId] = current - 1
    }
}

function incrementQty(item: CartLineItemDTO): void {
    const current = qtyMap[item.id] ?? 0
    const max = item.stocked_quantity ?? Infinity
    if (current < max) {
        qtyMap[item.id] = current + 1
    }
}

async function updateCount(item: CartLineItemDTO): Promise<void> {
    const desiredQty = qtyMap[item.id] ?? Number(item.quantity)
    const currentQty = Number(item.quantity)
    const max = item.stocked_quantity ?? Infinity

    if (desiredQty === currentQty || desiredQty < 1 || desiredQty > max || !cart.value?.id) {
        return
    }

    updating[item.id] = true
    cartActionError.value = null

    try {
        const variant = {
            inventory_quantity: item.stocked_quantity ?? desiredQty,
            id: item.variant_id ?? null,
            title: item.variant_title ?? "",
            calculated_price: { calculated_amount: Number(item.unit_price) }
        }
        await updateLineItem(variant, desiredQty, true)
    } catch (err) {
        console.error("Failed to update count:", err)
        cartActionError.value = "Could not update your cart quantity. Please try again."
    } finally {
        updating[item.id] = false
    }
}

onMounted(async () => {
    if (!cart.value) {
        await loadCart()
    }
    isCartLoading.value = false
})

async function applyCoupon(): Promise<void> {
    if (!cart.value?.id || isCouponDisabled.value) {
        return
    }

    isApplyingCoupon.value = true
    couponError.value = null
    try {
        await $fetch("/api/cart/apply-promotion", {
            method: "POST",
            body: {
                cartId: cart.value.id,
                promoCode: trimmedCouponCode.value
            }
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

function getAmountWithTax(item: CartLineItemDTO): number {
    const pricedItem = item as PricedCartLineItem
    const savedQuantity = Math.max(Number(item.quantity) || 1, 1)
    const desiredQuantity = Math.max(Number(qtyMap[item.id] ?? item.quantity) || 1, 1)
    const unitAmountWithTax = pricedItem.total != null ? Number(pricedItem.total) / savedQuantity : Number(pricedItem.unit_price ?? 0)

    return unitAmountWithTax * desiredQuantity
}

function getAmountWithoutTax(item: CartLineItemDTO): number {
    const pricedItem = item as PricedCartLineItem
    const savedQuantity = Math.max(Number(item.quantity) || 1, 1)
    const desiredQuantity = Math.max(Number(qtyMap[item.id] ?? item.quantity) || 1, 1)

    if (pricedItem.subtotal != null) {
        return (Number(pricedItem.subtotal) / savedQuantity) * desiredQuantity
    }

    return getAmountWithTax(item) - (Number(pricedItem.tax_total ?? 0) / savedQuantity) * desiredQuantity
}

async function removePromotion(promoCode: string | undefined): Promise<void> {
    if (!cart.value?.id || !promoCode) {
        return
    }

    try {
        await $fetch("/api/cart/remove-promotion", {
            method: "DELETE",
            body: {
                cartId: cart.value.id,
                promo_codes: [promoCode]
            }
        })

        await loadCart()
        couponError.value = null
    } catch (err) {
        console.error("Failed to remove promotion:", err)
        couponError.value = "Could not remove this promotion. Please try again."
    }
}

async function updateCart(): Promise<void> {
    if (!cart.value?.items?.length || !isCartDirty.value) {
        return
    }

    cartActionError.value = null
    await Promise.all(cart.value.items.map((item) => updateCount(item)))
}

function getPromotionValue(promo: { application_method?: { value?: number | string | null } | null }): string {
    const value = Number(promo.application_method?.value ?? 0)
    return formatPrice(value, currencyCode.value)
}
</script>

<template>
    <main class="bg-linear-to-b from-blue-50 via-white to-slate-50 pt-28 pb-14 sm:pt-32 sm:pb-18">
        <div class="mx-auto w-full max-w-7xl px-4 pt-8 sm:px-6">
            <section class="grid gap-5 lg:gap-7 xl:grid-cols-2">
                <div class="space-y-5 sm:space-y-6">
                    <CartHero :total="displayTotal" :item-count="cartItemCount" :continue-shopping-url="allProductsPath" />

                    <section
                        class="shadow-panel rounded-3xl border border-white/80 bg-linear-to-b from-white to-slate-50 p-4 sm:p-5"
                    >
                        <div
                            v-if="recoveryMessage"
                            class="rounded-card-sm mb-4 flex items-start justify-between gap-3 border border-amber-200/80 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950"
                            role="status"
                        >
                            <p>{{ recoveryMessage }}</p>
                            <BaseButton
                                type="button"
                                class="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-full border border-amber-200 bg-white/80 text-amber-900 transition hover:bg-white focus-visible:ring-2 focus-visible:ring-amber-200 focus-visible:outline-hidden"
                                aria-label="Dismiss cart recovery message"
                                @click="clearRecoveryMessage"
                            >
                                <span aria-hidden="true">x</span>
                            </BaseButton>
                        </div>

                        <div
                            v-if="cartActionError"
                            class="rounded-card-sm mb-4 border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-700"
                            role="alert"
                        >
                            {{ cartActionError }}
                        </div>

                        <div v-if="isCartLoading" class="grid justify-items-center gap-4 px-4 py-14 text-center">
                            <span
                                class="border-brand-200 border-t-brand-700 inline-flex h-10 w-10 animate-spin rounded-full border-4"
                            ></span>
                            <p class="text-sm leading-6 text-slate-600">Loading your cart...</p>
                        </div>

                        <template v-else-if="hasCartItems">
                            <div class="grid gap-4">
                                <CartLineItem
                                    v-for="item in cart?.items || []"
                                    :key="item.id"
                                    :item="item"
                                    :quantity="qtyMap[item.id] ?? Number(item.quantity)"
                                    :max-quantity="item.stocked_quantity ?? Infinity"
                                    :amount-with-tax="getAmountWithTax(item)"
                                    :amount-without-tax="getAmountWithoutTax(item)"
                                    @remove="removeItem(item.id)"
                                    @decrement="decrementQty(item.id)"
                                    @increment="incrementQty(item)"
                                    @quantity-input="onQuantityInput(item, $event)"
                                />
                            </div>

                            <div class="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                <p class="text-sm leading-6 text-slate-600">
                                    <span v-if="isCartDirty">You have unsaved quantity changes.</span>
                                    <span v-else>Your cart is up to date and ready for checkout.</span>
                                </p>
                                <BaseButton
                                    type="button"
                                    variant="accent" class="min-h-12 px-6"
                                    :disabled="!isCartDirty || isUpdatingCart"
                                    @click="updateCart"
                                >
                                    <span
                                        v-if="isUpdatingCart"
                                        class="mr-2 inline-flex h-4 w-4 animate-spin rounded-full border-2 border-slate-900/40 border-t-slate-950"
                                    ></span>
                                    Update cart
                                </BaseButton>
                            </div>
                        </template>

                        <div
                            v-else
                            class="grid justify-items-start gap-4 rounded-3xl border border-slate-200/80 bg-white/90 p-6 shadow-lg sm:p-8"
                        >
                            <div
                                class="inline-flex h-13 w-13 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-900"
                            >
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    class="h-6 w-6"
                                    stroke="currentColor"
                                    stroke-width="1.8"
                                    aria-hidden="true"
                                >
                                    <path
                                        d="M3 4h2l2.2 10.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.76L21 7H7.4"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                    />
                                    <path
                                        d="M10 20a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm8 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                    />
                                </svg>
                            </div>
                            <div>
                                <h2 class="text-2xl leading-tight font-semibold tracking-tight text-slate-950">
                                    Your cart is empty
                                </h2>
                                <p class="mt-3 max-w-xl text-sm leading-7 text-slate-600 sm:text-base">
                                    Add a few products you love and come back here to review everything before checkout.
                                </p>
                            </div>
                            <NuxtLink :to="allProductsPath" class="ui-btn-accent min-h-12 px-6"> Browse products </NuxtLink>
                        </div>
                    </section>
                </div>

                <aside class="xl:sticky xl:top-6 xl:self-start">
                    <CartSummary
                        :item-count="cartItemCount"
                        :promotion-count="appliedPromotionCount"
                        :coupon-code="couponCode"
                        :has-cart-items="hasCartItems"
                        :is-cart-dirty="isCartDirty"
                        :is-applying-coupon="isApplyingCoupon"
                        :is-coupon-disabled="isCouponDisabled"
                        :is-checkout-disabled="isCheckoutDisabled"
                        :coupon-hint="couponHint"
                        :coupon-error="couponError"
                        :subtotal="displaySubtotal"
                        :tax="displayTax"
                        :total="displayTotal"
                        :promotions="cart?.promotions || []"
                        :promotion-value="getPromotionValue"
                        @update="couponCode = $event"
                        @submit="applyCoupon"
                        @remove-promotion="removePromotion"
                    />
                </aside>
            </section>
        </div>
    </main>
</template>
