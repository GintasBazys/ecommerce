<script setup lang="ts">
import type { CustomerAddressDTO } from "@medusajs/types"
import type { AddressErrors, CountryOption, EditableAddressField } from "~/types/checkout"
import type { Address } from "~/types/interfaces"

import CheckoutAddressFields from "~/components/Checkout/CheckoutAddressFields.vue"
import CheckoutStepPanel from "~/components/Checkout/CheckoutStepPanel.vue"
import { ERROR_MESSAGES } from "~/utils/errorMessages"

const regionMessages = ERROR_MESSAGES.region

// Step 2: billing and (optionally separate) shipping address, with saved addresses for signed-in customers.
const props = defineProps<{
    currentStep: string
    identityCompleted: boolean
    addressCompleted: boolean
    useSeparateShipping: boolean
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
    isRegionReady: boolean
    isRegionLoading: boolean
    regionErrorMessage: string | null
    // Signing in is still attaching the cart and fetching saved addresses: the form waits so it does not
    // appear empty and then fill in.
    isPreparing?: boolean
}>()

const emit = defineEmits<{
    "update:useSeparateShipping": [value: boolean]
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
    const address = props.useSeparateShipping ? props.shippingAddress : props.billingAddress
    const name = [address.first_name, address.last_name].filter(Boolean).join(" ")
    const city = [address.postal_code, address.city].filter(Boolean).join(" ")

    return [name, address.address_1, city, address.country_code?.toUpperCase()].filter(Boolean).join(", ")
})

function onSeparateShippingChange(event: Event): void {
    emit("update:useSeparateShipping", event.target instanceof HTMLInputElement ? event.target.checked : false)
}

function getSavedAddressTitle(address: CustomerAddressDTO): string {
    const name = [address.first_name, address.last_name].filter(Boolean).join(" ")
    return address.address_name || name || "Saved address"
}

function getSavedAddressLines(address: CustomerAddressDTO): string[] {
    const cityLine = [address.postal_code, address.city].filter(Boolean).join(" ")
    const regionLine = [address.province, address.country_code?.toUpperCase()].filter(Boolean).join(", ")

    return [address.address_1, address.address_2, cityLine, regionLine, address.phone].filter((line): line is string => Boolean(line))
}

function onSavedAddressChange(event: Event, target: "billing" | "shipping"): void {
    const value = event.target instanceof HTMLInputElement ? event.target.value : ""

    if (target === "billing") {
        emit("update:selectedBillingSavedAddressId", value)
        return
    }

    emit("update:selectedShippingSavedAddressId", value)
}
</script>

<template>
    <CheckoutStepPanel :step="2" title="Delivery address" :state="state" editable edit-label="delivery address" @edit="emit('edit')">
        <template #summary>{{ deliverySummary }}</template>

        <div v-if="isPreparing || isSavedAddressesLoading" class="grid gap-4" role="status">
            <span class="sr-only">Loading your saved addresses...</span>
            <div class="grid gap-3 sm:grid-cols-2" aria-hidden="true">
                <div v-for="item in 2" :key="item" class="h-28 animate-pulse rounded-xl bg-slate-100"></div>
            </div>
            <div class="h-12 animate-pulse rounded-xl bg-slate-100" aria-hidden="true"></div>
            <div class="h-12 animate-pulse rounded-xl bg-slate-100" aria-hidden="true"></div>
        </div>

        <form v-else class="grid gap-6" novalidate @submit.prevent="emit('submit')">
            <p v-if="isRegionLoading" class="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600" role="status">
                {{ regionMessages.loadingPricing }}
            </p>
            <p v-else-if="!isRegionReady" class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="status">
                {{ regionErrorMessage || regionMessages.deliveryCountries }}
            </p>

            <fieldset v-if="savedAddressesError || savedAddresses.length" class="grid gap-3">
                <legend class="mb-3 text-base font-bold text-slate-950">Saved addresses</legend>

                <p v-if="savedAddressesError" class="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
                    {{ savedAddressesError }}
                </p>

                <div v-else class="grid gap-3 sm:grid-cols-2">
                    <label
                        v-for="address in savedAddresses"
                        :key="address.id"
                        class="flex cursor-pointer gap-3 rounded-xl border p-4 transition focus-within:ring-2 focus-within:ring-amber-300 motion-reduce:transition-none"
                        :class="selectedBillingSavedAddressId === address.id ? 'border-slate-950 bg-slate-50' : 'border-slate-200 hover:border-slate-400'"
                    >
                        <input
                            type="radio"
                            name="checkout-saved-billing-address"
                            class="mt-1 h-4 w-4 shrink-0 accent-slate-950"
                            :value="address.id"
                            :checked="selectedBillingSavedAddressId === address.id"
                            @change="onSavedAddressChange($event, 'billing')"
                        />
                        <span class="grid gap-1 text-sm">
                            <span class="font-semibold text-slate-950">{{ getSavedAddressTitle(address) }}</span>
                            <span class="grid text-slate-600">
                                <span v-for="line in getSavedAddressLines(address)" :key="line">{{ line }}</span>
                            </span>
                        </span>
                    </label>
                </div>
            </fieldset>

            <CheckoutAddressFields
                :title="useSeparateShipping ? 'Billing address' : 'Billing and delivery address'"
                :hide-title="!useSeparateShipping"
                prefix="checkout-billing"
                autocomplete-prefix="billing"
                :address="billingAddress"
                :errors="billingErrors"
                :countries="countries"
                :country-disabled="!isRegionReady"
                @update:field="emit('update:billingField', $event)"
            />

            <label class="flex cursor-pointer items-center gap-3 text-sm font-semibold text-slate-950">
                <input type="checkbox" class="h-4 w-4 shrink-0 accent-slate-950" :checked="useSeparateShipping" @change="onSeparateShippingChange" />
                Ship to a different address
            </label>

            <fieldset v-if="useSeparateShipping && savedAddresses.length" class="grid gap-3">
                <legend class="mb-3 text-base font-bold text-slate-950">Saved delivery addresses</legend>
                <div class="grid gap-3 sm:grid-cols-2">
                    <label
                        v-for="address in savedAddresses"
                        :key="address.id"
                        class="flex cursor-pointer gap-3 rounded-xl border p-4 transition focus-within:ring-2 focus-within:ring-amber-300 motion-reduce:transition-none"
                        :class="selectedShippingSavedAddressId === address.id ? 'border-slate-950 bg-slate-50' : 'border-slate-200 hover:border-slate-400'"
                    >
                        <input
                            type="radio"
                            name="checkout-saved-shipping-address"
                            class="mt-1 h-4 w-4 shrink-0 accent-slate-950"
                            :value="address.id"
                            :checked="selectedShippingSavedAddressId === address.id"
                            @change="onSavedAddressChange($event, 'shipping')"
                        />
                        <span class="grid gap-1 text-sm">
                            <span class="font-semibold text-slate-950">{{ getSavedAddressTitle(address) }}</span>
                            <span class="grid text-slate-600">
                                <span v-for="line in getSavedAddressLines(address)" :key="line">{{ line }}</span>
                            </span>
                        </span>
                    </label>
                </div>
            </fieldset>

            <CheckoutAddressFields
                v-if="useSeparateShipping"
                title="Delivery address"
                prefix="checkout-shipping"
                autocomplete-prefix="shipping"
                :address="shippingAddress"
                :errors="shippingErrors"
                :countries="countries"
                :country-disabled="!isRegionReady"
                @update:field="emit('update:shippingField', $event)"
            />

            <button type="submit" class="ui-btn-accent h-12 w-full text-base sm:w-auto sm:justify-self-end sm:px-8" :disabled="isSubmitting || !isRegionReady">
                {{ isSubmitting ? "Saving..." : "Continue to payment" }}
            </button>
        </form>
    </CheckoutStepPanel>
</template>
