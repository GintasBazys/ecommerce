<script setup lang="ts">
import type { CustomerAddressDTO } from "@medusajs/types"
import type { AddressErrors, CheckoutStep, CountryOption, EditableAddressField } from "~/types/checkout"
import type { Address } from "~/types/interfaces"

import CheckoutAddressFields from "~/components/Checkout/CheckoutAddressFields.vue"
import CheckoutSavedAddressOptions from "~/components/Checkout/CheckoutSavedAddressOptions.vue"
import CheckoutStepPanel from "~/components/Checkout/CheckoutStepPanel.vue"
import AlertMessage from "~/components/Shared/AlertMessage.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import { focusFirstInvalidField } from "~/utils/focusFirstInvalidField"

// Step 2: billing and (optionally separate) shipping address, with saved addresses for signed-in customers.
// Checkout renders the steps only once the region is ready, so the countries are always available here.
const props = defineProps<{
    currentStep: CheckoutStep
    identityCompleted: boolean
    addressCompleted: boolean
    billingAddress: Address
    shippingAddress: Address
    billingErrors: AddressErrors
    shippingErrors: AddressErrors
    countries: CountryOption[]
    savedAddresses: CustomerAddressDTO[]
    isSavedAddressesLoading: boolean
    savedAddressesError: string | null
    selectedBillingSavedAddressId: string
    selectedShippingSavedAddressId: string
    isSubmitting: boolean
    // Signing in is still attaching the cart and fetching saved addresses: the form waits so it does not
    // appear empty and then fill in.
    isPreparing: boolean
}>()

const useSeparateShipping = defineModel<boolean>("useSeparateShipping", { required: true })

const emit = defineEmits<{
    "update:selectedBillingSavedAddressId": [value: string]
    "update:selectedShippingSavedAddressId": [value: string]
    "update:billingField": [payload: { field: EditableAddressField; value: string }]
    "update:shippingField": [payload: { field: EditableAddressField; value: string }]
    edit: []
    submit: []
}>()

const state = computed<"current" | "complete" | "upcoming">(() => {
    if (!props.identityCompleted) {
        return "upcoming"
    }

    return props.addressCompleted && props.currentStep !== "address" ? "complete" : "current"
})
const deliverySummary = computed<string>(() => {
    const address = useSeparateShipping.value ? props.shippingAddress : props.billingAddress
    const name = [address.first_name, address.last_name].filter(Boolean).join(" ")
    const city = [address.postal_code, address.city].filter(Boolean).join(" ")

    return [name, address.address_1, city, address.country_code?.toUpperCase()].filter(Boolean).join(", ")
})

// The page checks the form as it handles the event, so what it found is marked when this looks for it.
function submit(event: Event): void {
    emit("submit")
    void focusFirstInvalidField(event.currentTarget)
}
</script>

<template>
    <CheckoutStepPanel :step="2" :title="$t('checkout.address.title')" :state="state" editable :edit-label="$t('checkout.address.editLabel')" @edit="emit('edit')">
        <template #summary>{{ deliverySummary }}</template>

        <div v-if="isPreparing || isSavedAddressesLoading" class="grid gap-4" role="status">
            <span class="sr-only">{{ $t("checkout.address.loadingSaved") }}</span>
            <div class="grid gap-3 sm:grid-cols-2" aria-hidden="true">
                <div v-for="item in 2" :key="item" class="h-28 animate-pulse rounded-xl bg-slate-100"></div>
            </div>
            <div class="h-12 animate-pulse rounded-xl bg-slate-100" aria-hidden="true"></div>
            <div class="h-12 animate-pulse rounded-xl bg-slate-100" aria-hidden="true"></div>
        </div>

        <form v-else class="grid gap-6" novalidate @submit.prevent="submit">
            <fieldset v-if="savedAddressesError || savedAddresses.length" class="grid gap-3">
                <legend class="mb-3 text-base font-bold text-ink-primary">{{ $t("checkout.address.saved") }}</legend>

                <AlertMessage v-if="savedAddressesError">{{ savedAddressesError }}</AlertMessage>

                <CheckoutSavedAddressOptions
                    v-else
                    :model-value="selectedBillingSavedAddressId"
                    :addresses="savedAddresses"
                    name="checkout-saved-billing-address"
                    @update:model-value="emit('update:selectedBillingSavedAddressId', $event)"
                />
            </fieldset>

            <CheckoutAddressFields
                :title="useSeparateShipping ? $t('checkout.address.billing') : $t('checkout.address.billingAndDelivery')"
                :hide-title="!useSeparateShipping"
                prefix="checkout-billing"
                autocomplete-prefix="billing"
                :address="billingAddress"
                :errors="billingErrors"
                :countries="countries"
                @update:field="emit('update:billingField', $event)"
            />

            <label class="flex cursor-pointer items-center gap-3 text-sm font-semibold text-ink-primary">
                <input v-model="useSeparateShipping" type="checkbox" class="h-4 w-4 shrink-0 accent-slate-950" />
                {{ $t("checkout.address.separateShipping") }}
            </label>

            <fieldset v-if="useSeparateShipping && savedAddresses.length" class="grid gap-3">
                <legend class="mb-3 text-base font-bold text-ink-primary">{{ $t("checkout.address.savedDelivery") }}</legend>
                <CheckoutSavedAddressOptions
                    :model-value="selectedShippingSavedAddressId"
                    :addresses="savedAddresses"
                    name="checkout-saved-shipping-address"
                    @update:model-value="emit('update:selectedShippingSavedAddressId', $event)"
                />
            </fieldset>

            <CheckoutAddressFields
                v-if="useSeparateShipping"
                :title="$t('checkout.address.title')"
                prefix="checkout-shipping"
                autocomplete-prefix="shipping"
                :address="shippingAddress"
                :errors="shippingErrors"
                :countries="countries"
                @update:field="emit('update:shippingField', $event)"
            />

            <BaseButton type="submit" variant="accent" class="h-12 w-full text-base sm:w-auto sm:justify-self-end sm:px-8" :disabled="isSubmitting">
                {{ isSubmitting ? $t("common.saving") : $t("checkout.address.continue") }}
            </BaseButton>
        </form>
    </CheckoutStepPanel>
</template>
