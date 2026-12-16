<script setup lang="ts">
import BaseButton from "~/components/Shared/BaseButton.vue"

// The cart's order summary: totals and the checkout button. The default slot goes below them (the cart
// page puts the promo code and gift card fields there).
defineProps<{
    subtotal: string
    discount: string | null
    // Gift cards and store credit, as formatted amounts taken off the total.
    credits: { label: string; value: string }[]
    // Tax included in the total, shown as a note under it.
    tax: string
    total: string
    isSaving: boolean
    isCheckoutDisabled: boolean
    checkoutHint: string | null
}>()

const checkoutHintId = useId()
</script>

<template>
    <section class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6" aria-labelledby="cart-summary-title">
        <h2 id="cart-summary-title" class="text-lg font-bold text-ink-primary">{{ $t("cart.summary") }}</h2>

        <dl class="mt-4 grid gap-2.5 text-sm">
            <div class="flex items-center justify-between gap-3">
                <dt class="text-ink-muted">{{ $t("cart.subtotal") }}</dt>
                <dd class="font-semibold text-ink-primary">{{ subtotal }}</dd>
            </div>
            <div v-if="discount" class="flex items-center justify-between gap-3">
                <dt class="text-ink-muted">{{ $t("cart.discount") }}</dt>
                <dd class="font-semibold text-success-700">−{{ discount }}</dd>
            </div>
            <div class="flex items-center justify-between gap-3">
                <dt class="text-ink-muted">{{ $t("cart.shipping") }}</dt>
                <dd class="text-ink-muted">{{ $t("cart.shippingLater") }}</dd>
            </div>
            <div v-for="credit in credits" :key="credit.label" class="flex items-center justify-between gap-3">
                <dt class="text-ink-muted">{{ credit.label }}</dt>
                <dd class="font-semibold text-success-700">−{{ credit.value }}</dd>
            </div>
            <div class="mt-1.5 flex items-center justify-between gap-3 border-t border-slate-200 pt-3.5" aria-live="polite" aria-atomic="true">
                <dt class="text-base font-bold text-ink-primary">{{ $t("cart.total") }}</dt>
                <dd class="text-xl font-bold text-ink-primary">
                    <span v-if="isSaving" class="sr-only">{{ $t("cart.updatingTotal") }} </span>
                    <span :class="isSaving ? 'opacity-50' : ''">{{ total }}</span>
                </dd>
            </div>
        </dl>
        <p class="mt-1 text-right text-xs text-ink-subtle" :class="isSaving ? 'opacity-50' : ''">{{ $t("product.inclTax", { tax }) }}</p>

        <NuxtLinkLocale
            v-if="!isCheckoutDisabled"
            to="/checkout"
            class="ui-btn-accent mt-5 h-12 w-full text-base"
        >
            {{ $t("cart.checkout") }}
        </NuxtLinkLocale>
        <BaseButton
            v-else
            variant="accent" class="mt-5 h-12 w-full text-base"
            disabled
            :aria-describedby="checkoutHint ? checkoutHintId : undefined"
        >
            {{ $t("cart.checkout") }}
        </BaseButton>
        <p v-if="checkoutHint" :id="checkoutHintId" class="mt-2 text-center text-sm text-ink-muted" role="status">{{ checkoutHint }}</p>


        <slot />
    </section>
</template>
