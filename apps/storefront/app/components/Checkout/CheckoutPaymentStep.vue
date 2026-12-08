<script setup lang="ts">
import type { CheckoutStep } from "~/types/checkout"
import type { ShippingOption } from "~/types/interfaces"

import CheckoutStepPanel from "~/components/Checkout/CheckoutStepPanel.vue"

// Step 3: shipping method and the Stripe payment element, then the place-order button.
const props = defineProps<{
    currentStep: CheckoutStep
    addressCompleted: boolean
    isShippingLoading: boolean
    shippingOptions: ShippingOption[]
    selectedShippingOptionId: string | null
    clientSecretValue: string | null
    isPaymentInitializing: boolean
    isLoading: boolean
    isRedirectingToOrder: boolean
    getShippingOptionLabel: (_option: ShippingOption) => string
}>()

const emit = defineEmits<{
    "update:selectedShippingOptionId": [value: string]
    submit: []
}>()

const isOpen = computed<boolean>(() => props.addressCompleted && props.currentStep === "payment")
const needsShippingSelection = computed<boolean>(() => isOpen.value && props.shippingOptions.length > 0 && !props.selectedShippingOptionId)
const isPlaceOrderDisabled = computed<boolean>(
    () =>
        !props.clientSecretValue ||
        needsShippingSelection.value ||
        props.isShippingLoading ||
        props.isPaymentInitializing ||
        props.isLoading ||
        props.isRedirectingToOrder
)
const placeOrderLabel = computed<string>(() => {
    if (props.isRedirectingToOrder) {
        return "Finishing order..."
    }

    return props.isLoading || props.isPaymentInitializing ? "Processing..." : "Pay now"
})

const paymentDisabledReason = computed<string | null>(() => {
    if (needsShippingSelection.value) {
        return "Select a shipping method to continue."
    }

    if (props.isPaymentInitializing) {
        return "Payment details are still loading."
    }

    return null
})
</script>

<template>
    <CheckoutStepPanel :step="3" title="Shipping and payment" :state="isOpen ? 'current' : 'upcoming'">
        <div class="grid gap-6">
            <fieldset>
                <legend class="mb-3 text-base font-bold text-slate-950">Shipping method</legend>

                <div v-if="isShippingLoading" class="grid gap-2" role="status">
                    <span class="sr-only">Loading shipping methods...</span>
                    <div class="h-14 animate-pulse rounded-xl bg-slate-100" aria-hidden="true"></div>
                    <div class="h-14 animate-pulse rounded-xl bg-slate-100" aria-hidden="true"></div>
                </div>

                <div v-else-if="shippingOptions.length" class="grid gap-2">
                    <label
                        v-for="option in shippingOptions"
                        :key="option.id"
                        class="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition focus-within:ring-2 focus-within:ring-amber-300 motion-reduce:transition-none"
                        :class="selectedShippingOptionId === option.id ? 'border-slate-950 bg-slate-50' : 'border-slate-200 hover:border-slate-400'"
                    >
                        <input
                            :checked="selectedShippingOptionId === option.id"
                            type="radio"
                            name="checkout-shipping-option"
                            :value="option.id"
                            class="h-4 w-4 shrink-0 accent-slate-950"
                            @change="emit('update:selectedShippingOptionId', option.id)"
                        />
                        <span class="min-w-0 flex-1 font-semibold text-slate-950">{{ getShippingOptionLabel(option) }}</span>
                    </label>
                </div>

                <p v-else class="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                    No shipping methods are available for this address.
                </p>
            </fieldset>

            <div>
                <h3 class="mb-3 text-base font-bold text-slate-950">Payment</h3>
                <div class="min-h-24 rounded-xl border border-slate-200 p-4">
                    <div v-if="isPaymentInitializing && !clientSecretValue" class="grid gap-3" aria-hidden="true">
                        <div class="h-11 animate-pulse rounded-lg bg-slate-100"></div>
                        <div class="h-11 animate-pulse rounded-lg bg-slate-100"></div>
                    </div>
                    <div id="link-authentication-element"></div>
                    <div id="payment-element" class="mt-4"></div>
                </div>
            </div>

            <div class="grid gap-3">
                <p v-if="paymentDisabledReason" id="payment-disabled-reason" class="text-sm text-amber-900" role="status">
                    {{ paymentDisabledReason }}
                </p>

                <button
                    type="button"
                    class="ui-btn-accent h-12 w-full text-base"
                    :disabled="isPlaceOrderDisabled"
                    :aria-describedby="paymentDisabledReason ? 'payment-disabled-reason' : undefined"
                    @click="emit('submit')"
                >
                    {{ placeOrderLabel }}
                </button>

                <ul class="grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
                    <li class="flex items-center gap-2">
                        <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-slate-500" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                            <path d="M12 3l7 3v5c0 4.4-2.9 8.4-7 9-4.1-.6-7-4.6-7-9V6z" />
                            <path d="m9.5 12 1.7 1.7 3.3-3.4" />
                        </svg>
                        Secure checkout
                    </li>
                    <li class="flex items-center gap-2">
                        <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-slate-500" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                            <path d="M4 4v6h6M20 20v-6h-6M20 9A8 8 0 0 0 6.3 5.3L4 7M4 15a8 8 0 0 0 13.7 3.7L20 17" />
                        </svg>
                        <span>30-day returns · <NuxtLink to="/returns" class="font-semibold text-slate-950 underline underline-offset-2">Details</NuxtLink></span>
                    </li>
                </ul>
            </div>
        </div>
    </CheckoutStepPanel>
</template>
