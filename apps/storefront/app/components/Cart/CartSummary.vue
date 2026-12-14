<script setup lang="ts">
import type { PromotionSummary } from "~/types/checkout"

import BaseButton from "~/components/Shared/BaseButton.vue"

// The cart's order summary: totals, the checkout button and a collapsible promo code field. The default
// slot goes below the promo field (the cart page puts the gift card field there).
const props = defineProps<{
    subtotal: string
    discount: string | null
    // Gift cards and store credit, as formatted amounts taken off the total.
    credits: { label: string; value: string }[]
    tax: string
    total: string
    isSaving: boolean
    isCheckoutDisabled: boolean
    checkoutHint: string | null
    isApplyingCoupon: boolean
    isCouponDisabled: boolean
    couponError: string | null
    promotions: PromotionSummary[]
    promotionValue: (_promo: PromotionSummary) => string
}>()

const couponCode = defineModel<string>("couponCode", { required: true })

const emit = defineEmits<{
    submit: []
    removePromotion: [code: string]
}>()

const couponInputId = useId()
const checkoutHintId = useId()
// The promo field starts open when a code is applied or an error needs to stay visible.
const isPromoOpen = ref<boolean>(props.promotions.length > 0 || Boolean(props.couponError))

watch(
    () => props.couponError,
    (error) => {
        if (error) {
            isPromoOpen.value = true
        }
    }
)

function onPromoToggle(event: Event): void {
    isPromoOpen.value = event.target instanceof HTMLDetailsElement ? event.target.open : isPromoOpen.value
}
</script>

<template>
    <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="cart-summary-title">
        <h2 id="cart-summary-title" class="text-lg font-bold text-ink-primary">Order summary</h2>

        <dl class="mt-4 grid gap-2.5 text-sm">
            <div class="flex items-center justify-between gap-3">
                <dt class="text-ink-muted">Subtotal</dt>
                <dd class="font-semibold text-ink-primary">{{ subtotal }}</dd>
            </div>
            <div v-if="discount" class="flex items-center justify-between gap-3">
                <dt class="text-ink-muted">Discount</dt>
                <dd class="font-semibold text-success-700">−{{ discount }}</dd>
            </div>
            <div class="flex items-center justify-between gap-3">
                <dt class="text-ink-muted">Shipping</dt>
                <dd class="text-ink-muted">Calculated at checkout</dd>
            </div>
            <div class="flex items-center justify-between gap-3">
                <dt class="text-ink-muted">Tax</dt>
                <dd class="font-semibold text-ink-primary">{{ tax }}</dd>
            </div>
            <div v-for="credit in credits" :key="credit.label" class="flex items-center justify-between gap-3">
                <dt class="text-ink-muted">{{ credit.label }}</dt>
                <dd class="font-semibold text-success-700">−{{ credit.value }}</dd>
            </div>
            <div class="mt-1.5 flex items-center justify-between gap-3 border-t border-slate-200 pt-3.5" aria-live="polite" aria-atomic="true">
                <dt class="text-base font-bold text-ink-primary">Total</dt>
                <dd class="text-xl font-bold text-ink-primary">
                    <span v-if="isSaving" class="sr-only">Updating total. </span>
                    <span :class="isSaving ? 'opacity-50' : ''">{{ total }}</span>
                </dd>
            </div>
        </dl>

        <NuxtLink
            v-if="!isCheckoutDisabled"
            to="/checkout"
            class="ui-btn-accent mt-5 h-12 w-full text-base"
        >
            Checkout
        </NuxtLink>
        <BaseButton
            v-else
            variant="accent" class="mt-5 h-12 w-full text-base"
            disabled
            :aria-describedby="checkoutHint ? checkoutHintId : undefined"
        >
            Checkout
        </BaseButton>
        <p v-if="checkoutHint" :id="checkoutHintId" class="mt-2 text-center text-sm text-ink-muted" role="status">{{ checkoutHint }}</p>

        <div v-if="promotions.length" class="mt-5 flex flex-wrap gap-2">
            <span
                v-for="promo in promotions"
                :key="promo.id"
                class="inline-flex items-center gap-1 rounded-lg border border-success-200 bg-success-50 py-1 pr-1 pl-3 text-sm text-success-900"
            >
                <span class="font-semibold">{{ promo.code }}</span>
                <span class="text-success-800">({{ promotionValue(promo) }})</span>
                <!-- Promotions are removed by code; automatic ones without a code stay applied. -->
                <button
                    v-if="promo.code"
                    type="button"
                    class="inline-flex h-7 w-7 items-center justify-center rounded-md transition hover:bg-white focus-visible:ring-2 focus-visible:ring-success-300 focus-visible:outline-hidden"
                    :aria-label="`Remove promotion ${promo.code}`"
                    @click="emit('removePromotion', promo.code)"
                >
                    <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4" aria-hidden="true">
                        <path
                            d="M5.22 5.22a.75.75 0 0 1 1.06 0L10 8.94l3.72-3.72a.75.75 0 1 1 1.06 1.06L11.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06L10 11.06l-3.72 3.72a.75.75 0 1 1-1.06-1.06L8.94 10 5.22 6.28a.75.75 0 0 1 0-1.06Z"
                        />
                    </svg>
                </button>
            </span>
        </div>

        <details class="group mt-5 border-t border-slate-200 pt-4" :open="isPromoOpen" @toggle="onPromoToggle">
            <summary
                class="flex cursor-pointer list-none items-center justify-between gap-3 rounded text-sm font-semibold text-ink-primary focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden [&::-webkit-details-marker]:hidden"
            >
                Promo code
                <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4 text-ink-subtle transition-transform group-open:rotate-180" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                    <path d="m5 7.5 5 5 5-5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
            </summary>

            <form class="mt-3 flex gap-2" novalidate @submit.prevent="emit('submit')">
                <label :for="couponInputId" class="sr-only">Promo code</label>
                <input
                    :id="couponInputId"
                    v-model="couponCode"
                    name="couponTextInput"
                    type="text"
                    autocomplete="off"
                    autocapitalize="characters"
                    spellcheck="false"
                    placeholder="Enter code"
                    class="ui-field min-h-11 flex-1"
                    :aria-invalid="couponError ? 'true' : undefined"
                    :aria-describedby="couponError ? `${couponInputId}-error` : undefined"
                />
                <BaseButton type="submit" variant="secondary" class="min-h-11 rounded-xl px-4" :disabled="isCouponDisabled">
                    {{ isApplyingCoupon ? "Applying..." : "Apply" }}
                </BaseButton>
            </form>
            <p v-if="couponError" :id="`${couponInputId}-error`" class="mt-2 text-sm text-danger-700" role="alert">{{ couponError }}</p>
        </details>

        <slot />
    </section>
</template>
