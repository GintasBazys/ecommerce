<script setup lang="ts">
import type { PromotionSummary } from "~/types/checkout"

import BaseButton from "~/components/Shared/BaseButton.vue"
import { useApiErrorMessage } from "~/composables/shared/useApiErrorMessage"
import { formatPrice } from "~/utils/formatPrice"
import { pageLanguage } from "~/utils/pageLanguage"

const { $api } = useNuxtApp()

const { t } = useI18n()
const { apiErrorMessage } = useApiErrorMessage()

// Promo codes on the cart: the applied promotions, each removable by code, and a collapsible field to apply
// another. Used by the cart and checkout summaries, so a shopper who goes straight to checkout can still
// enter a code.
const props = defineProps<{
    cartId: string | null
    promotions: PromotionSummary[]
    currencyCode: string
    disabled: boolean
}>()

const cartStore = useCartStore()
const inputId = useId()
const code = ref<string>("")
const error = ref<string | null>(null)
const isApplying = ref<boolean>(false)
const removingCode = ref<string | null>(null)
// Starts open when a code is applied, so the applied codes stay in view.
const isOpen = ref<boolean>(props.promotions.length > 0)

const isApplyDisabled = computed<boolean>(() => props.disabled || isApplying.value || !code.value.trim())

watch(error, (message) => {
    if (message) {
        isOpen.value = true
    }
})

function onToggle(event: Event): void {
    isOpen.value = event.target instanceof HTMLDetailsElement ? event.target.open : isOpen.value
}

function promotionValue(promo: PromotionSummary): string {
    const value = Number(promo.application_method?.value ?? 0)

    return promo.application_method?.type === "percentage"
        ? new Intl.NumberFormat(pageLanguage(), { style: "percent", maximumFractionDigits: 2 }).format(value / 100)
        : formatPrice(value, props.currencyCode)
}

async function apply(): Promise<void> {
    if (!props.cartId || isApplyDisabled.value) {
        return
    }

    isApplying.value = true
    error.value = null

    try {
        await $api("/api/cart/apply-promotion", { method: "POST", body: { cartId: props.cartId, promoCode: code.value.trim() } })
        await cartStore.loadCart()
        code.value = ""
    } catch (err) {
        console.error("Coupon application error:", err)
        error.value = apiErrorMessage(err, t("cart.promo.applyFailed"))
    } finally {
        isApplying.value = false
    }
}

async function remove(promoCode: string): Promise<void> {
    if (!props.cartId || removingCode.value) {
        return
    }

    removingCode.value = promoCode
    error.value = null

    try {
        await $api("/api/cart/remove-promotion", { method: "DELETE", body: { cartId: props.cartId, promo_codes: [promoCode] } })
        await cartStore.loadCart()
    } catch (err) {
        console.error("Failed to remove promotion:", err)
        error.value = apiErrorMessage(err, t("cart.promo.removeFailed"))
    } finally {
        removingCode.value = null
    }
}
</script>

<template>
    <details class="group mt-4 border-t border-slate-200 pt-4" :open="isOpen" @toggle="onToggle">
        <summary
            class="flex cursor-pointer list-none items-center justify-between gap-3 rounded text-sm font-semibold text-ink-primary focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden [&::-webkit-details-marker]:hidden"
        >
            {{ $t("cart.promo.title") }}
            <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4 text-ink-subtle transition-transform group-open:rotate-180" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="m5 7.5 5 5 5-5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
        </summary>

        <ul v-if="promotions.length" class="mt-3 flex flex-wrap gap-2" :aria-label="$t('cart.promo.applied')">
            <li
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
                    class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition hover:bg-white focus-visible:ring-2 focus-visible:ring-success-300 focus-visible:outline-hidden disabled:opacity-50"
                    :aria-label="$t('cart.promo.remove', { code: promo.code })"
                    :disabled="disabled || removingCode !== null"
                    @click="remove(promo.code)"
                >
                    <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4" aria-hidden="true">
                        <path
                            d="M5.22 5.22a.75.75 0 0 1 1.06 0L10 8.94l3.72-3.72a.75.75 0 1 1 1.06 1.06L11.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06L10 11.06l-3.72 3.72a.75.75 0 1 1-1.06-1.06L8.94 10 5.22 6.28a.75.75 0 0 1 0-1.06Z"
                        />
                    </svg>
                </button>
            </li>
        </ul>

        <form class="mt-3 flex gap-2" novalidate @submit.prevent="apply">
            <label :for="inputId" class="sr-only">{{ $t("cart.promo.title") }}</label>
            <input
                :id="inputId"
                v-model="code"
                name="couponTextInput"
                type="text"
                autocomplete="off"
                autocapitalize="characters"
                spellcheck="false"
                :placeholder="$t('cart.promo.placeholder')"
                class="ui-field min-h-11 min-w-0 flex-1"
                :aria-invalid="error ? 'true' : undefined"
                :aria-describedby="error ? `${inputId}-error` : undefined"
            />
            <BaseButton type="submit" variant="secondary" class="min-h-11 rounded-xl px-4" :disabled="isApplyDisabled">
                {{ isApplying ? $t("cart.applying") : $t("cart.apply") }}
            </BaseButton>
        </form>
        <p v-if="error" :id="`${inputId}-error`" class="mt-2 text-sm text-danger-700" role="alert">{{ error }}</p>
    </details>
</template>
