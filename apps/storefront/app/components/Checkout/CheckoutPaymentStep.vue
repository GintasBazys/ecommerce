<script setup lang="ts">
import type { CheckoutStep } from "~/types/checkout"
import type { ShippingOption } from "~/types/interfaces"

import CheckoutStepPanel from "~/components/Checkout/CheckoutStepPanel.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"

const { t } = useI18n()

// Step 3: shipping method and the Stripe payment element, then the place-order button. Gift cards are
// delivered by email: that method is added for them and only shown here (emailDeliveryLabel), and a cart of
// gift cards only has no method to pick. Signed-in customers with store credit can choose to use it
// (storeCreditLabel is their balance). When gift cards or store credit pay for the whole order there is no
// card payment (isPaymentRequired false) and the button places the order.
const props = defineProps<{
    currentStep: CheckoutStep
    addressCompleted: boolean
    isShippingLoading: boolean
    shippingOptions: ShippingOption[]
    emailDeliveryLabel: string | null
    isEmailDeliveryMissing: boolean
    clientSecretValue: string | null
    isPaymentRequired: boolean
    storeCreditLabel: string | null
    isPaymentInitializing: boolean
    isLoading: boolean
    isRedirecting: boolean
    getShippingOptionLabel: (_option: ShippingOption) => string
}>()

const selectedShippingOptionId = defineModel<string | null>("selectedShippingOptionId", { required: true })
const useStoreCredit = defineModel<boolean>("useStoreCredit", { default: false })

const emit = defineEmits<{
    submit: []
}>()

const isOpen = computed<boolean>(() => props.addressCompleted && props.currentStep === "payment")
// Changing the choices would cancel the payment being taken.
const areChoicesLocked = computed<boolean>(() => props.isLoading || props.isRedirecting)
const needsShippingSelection = computed<boolean>(() => isOpen.value && props.shippingOptions.length > 0 && !selectedShippingOptionId.value)
const isPlaceOrderDisabled = computed<boolean>(
    () =>
        (props.isPaymentRequired && !props.clientSecretValue) ||
        needsShippingSelection.value ||
        props.isEmailDeliveryMissing ||
        props.isShippingLoading ||
        props.isPaymentInitializing ||
        areChoicesLocked.value
)
const placeOrderLabel = computed<string>(() => {
    if (props.isRedirecting) {
        return t("checkout.payment.finishing")
    }

    if (props.isLoading && !props.isPaymentRequired) {
        return t("checkout.payment.placing")
    }

    if (props.isLoading || props.isPaymentInitializing) {
        return t("checkout.payment.processing")
    }

    return props.isPaymentRequired ? t("checkout.payment.payNow") : t("checkout.payment.placeOrder")
})

const paymentDisabledReason = computed<string | null>(() => {
    if (needsShippingSelection.value) {
        return t("checkout.payment.selectShipping")
    }

    if (props.isEmailDeliveryMissing) {
        return t("checkout.payment.giftCardsUndeliverable")
    }

    // While the order is being placed the button says so; refreshing the cart then is part of placing it.
    if (areChoicesLocked.value || !props.isPaymentInitializing) {
        return null
    }

    // With nothing to pay there is no card form: the cart's shipping and credit are being brought up to date.
    return props.isPaymentRequired ? t("checkout.payment.detailsLoading") : t("checkout.payment.updatingTotal")
})
</script>

<template>
    <CheckoutStepPanel :step="3" :title="$t('checkout.payment.title')" :state="isOpen ? 'current' : 'upcoming'">
        <div class="grid gap-6">
            <fieldset>
                <legend class="mb-3 text-base font-bold text-ink-primary">{{ $t("checkout.payment.shippingMethod") }}</legend>

                <div v-if="isShippingLoading" class="grid gap-2" role="status">
                    <span class="sr-only">{{ $t("checkout.payment.loadingShipping") }}</span>
                    <div class="h-14 animate-pulse rounded-xl bg-slate-100" aria-hidden="true"></div>
                    <div class="h-14 animate-pulse rounded-xl bg-slate-100" aria-hidden="true"></div>
                </div>

                <div v-else-if="shippingOptions.length" class="grid gap-2">
                    <label
                        v-for="option in shippingOptions"
                        :key="option.id"
                        class="flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm transition focus-within:ring-2 focus-within:ring-focus motion-reduce:transition-none"
                        :class="selectedShippingOptionId === option.id ? 'border-slate-950 bg-surface-soft' : 'border-slate-200 hover:border-slate-400'"
                    >
                        <input
                            v-model="selectedShippingOptionId"
                            type="radio"
                            name="checkout-shipping-option"
                            :value="option.id"
                            :disabled="areChoicesLocked"
                            class="h-4 w-4 shrink-0 accent-slate-950"
                        />
                        <span class="min-w-0 flex-1 font-semibold text-ink-primary">{{ getShippingOptionLabel(option) }}</span>
                    </label>
                </div>

                <p v-else-if="!emailDeliveryLabel" class="rounded-xl border border-slate-200 bg-surface-soft px-4 py-3 text-sm text-ink-muted">
                    {{ $t("checkout.payment.noShipping") }}
                </p>

                <p
                    v-if="!isShippingLoading && emailDeliveryLabel"
                    class="mt-2 flex min-h-14 items-center gap-3 rounded-xl border border-slate-200 bg-surface-soft px-4 py-3 text-sm text-ink-secondary"
                >
                    <span class="font-semibold text-ink-primary">{{ $t("checkout.payment.giftCards") }}</span>
                    <span>{{ $t("checkout.payment.emailDelivery", { method: emailDeliveryLabel }) }}</span>
                </p>
            </fieldset>

            <div>
                <h3 class="mb-3 text-base font-bold text-ink-primary">{{ $t("checkout.payment.payment") }}</h3>
                <label
                    v-if="storeCreditLabel"
                    class="mb-3 flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm text-ink-secondary has-checked:border-accent-400 has-checked:bg-accent-50"
                >
                    <input
                        v-model="useStoreCredit"
                        type="checkbox"
                        class="size-4 accent-accent-500"
                        :disabled="isPaymentInitializing || areChoicesLocked"
                    />
                    <span>
                        <span class="font-semibold text-ink-primary">{{ $t("checkout.payment.useStoreCredit") }}</span>{{ " " }}<span
                            class="text-ink-muted"
                        >{{ $t("checkout.payment.available", { amount: storeCreditLabel }) }}</span>
                    </span>
                </label>
                <p v-if="!isPaymentRequired" class="rounded-xl border border-slate-200 bg-surface-soft p-4 text-sm text-ink-secondary">
                    {{ $t("checkout.payment.nothingToPay") }}
                </p>
                <div v-else class="min-h-24 rounded-xl border border-slate-200 p-4">
                    <div v-if="isPaymentInitializing && !clientSecretValue" class="grid gap-3" aria-hidden="true">
                        <div class="h-11 animate-pulse rounded-lg bg-slate-100"></div>
                        <div class="h-11 animate-pulse rounded-lg bg-slate-100"></div>
                    </div>
                    <div id="link-authentication-element"></div>
                    <div id="payment-element" class="mt-4"></div>
                </div>
            </div>

            <div class="grid gap-3">
                <p v-if="paymentDisabledReason" id="payment-disabled-reason" class="text-sm text-accent-900" role="status">
                    {{ paymentDisabledReason }}
                </p>

                <BaseButton
                    variant="accent" class="h-12 w-full text-base"
                    :disabled="isPlaceOrderDisabled"
                    :aria-describedby="paymentDisabledReason ? 'payment-disabled-reason' : undefined"
                    @click="emit('submit')"
                >
                    {{ placeOrderLabel }}
                </BaseButton>

                <ul class="grid gap-2 text-sm text-ink-muted sm:grid-cols-2">
                    <li class="flex items-center gap-2">
                        <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-ink-subtle" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                            <path d="M12 3l7 3v5c0 4.4-2.9 8.4-7 9-4.1-.6-7-4.6-7-9V6z" />
                            <path d="m9.5 12 1.7 1.7 3.3-3.4" />
                        </svg>
                        {{ $t("product.perks.secure") }}
                    </li>
                    <li class="flex items-center gap-2">
                        <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0 text-ink-subtle" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                            <path d="M4 4v6h6M20 20v-6h-6M20 9A8 8 0 0 0 6.3 5.3L4 7M4 15a8 8 0 0 0 13.7 3.7L20 17" />
                        </svg>
                        <span>{{ $t("product.perks.returns") }} · <NuxtLinkLocale to="/returns" class="font-semibold text-ink-primary underline underline-offset-2">{{ $t("product.perks.details") }}</NuxtLinkLocale></span>
                    </li>
                </ul>
            </div>
        </div>
    </CheckoutStepPanel>
</template>
