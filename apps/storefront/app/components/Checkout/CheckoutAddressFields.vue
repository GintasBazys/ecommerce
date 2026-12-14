<script setup lang="ts">
import type { AddressErrors, CountryOption, EditableAddressField } from "~/types/checkout"

import BaseSelect from "~/components/Shared/BaseSelect.vue"

const props = defineProps<{
    title: string
    // The step heading already names the address when there is only one, so the legend is read but not shown.
    hideTitle?: boolean
    prefix: string
    autocompletePrefix: string
    // A checkout address or a saved customer address; only the editable fields are read.
    address: Partial<Record<EditableAddressField, string | null>>
    errors: AddressErrors
    countries: CountryOption[]
    // Set while the delivery countries are loading or unavailable.
    countryDisabled?: boolean
}>()

const emit = defineEmits<{
    "update:field": [payload: { field: EditableAddressField; value: string }]
}>()

const countryOptions = computed<{ title: string; value: string }[]>(() => [
    { title: "Select a country", value: "" },
    ...props.countries.map((country) => ({
        title: country.display_name || country.iso_2.toUpperCase(),
        value: country.iso_2
    }))
])

type AddressInput = {
    field: EditableAddressField
    // Kept stable: the inputs' ids are `${prefix}-${id}`.
    id: string
    label: string
    autocomplete: string
    type?: "tel"
    optional?: boolean
}

// The form's rows; each row is a responsive grid with one column per field.
const rows: AddressInput[][] = [
    [
        { field: "first_name", id: "first-name", label: "First name", autocomplete: "given-name" },
        { field: "last_name", id: "last-name", label: "Last name", autocomplete: "family-name" }
    ],
    [{ field: "address_1", id: "address-1", label: "Address line 1", autocomplete: "address-line1" }],
    [{ field: "address_2", id: "address-2", label: "Address line 2", autocomplete: "address-line2", optional: true }],
    [
        { field: "postal_code", id: "postal-code", label: "Postal code", autocomplete: "postal-code" },
        { field: "city", id: "city", label: "City", autocomplete: "address-level2" },
        { field: "province", id: "province", label: "Province / State", autocomplete: "address-level1" }
    ],
    [
        { field: "country_code", id: "country", label: "Country", autocomplete: "country" },
        { field: "phone", id: "phone", label: "Phone", autocomplete: "tel", type: "tel" }
    ]
]
const rowColumns: Record<number, string> = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3" }

function fieldError(field: EditableAddressField): string {
    const errors: Partial<Record<EditableAddressField, string>> = props.errors
    return errors[field] || ""
}

function fieldErrorId(field: EditableAddressField): string {
    return `${props.prefix}-${field.replace(/_/g, "-")}-error`
}

function fieldErrorDescription(field: EditableAddressField): string | undefined {
    return fieldError(field) ? fieldErrorId(field) : undefined
}

function onInput(field: EditableAddressField, event: Event): void {
    if (event.target instanceof HTMLInputElement) {
        emit("update:field", { field, value: event.target.value })
    }
}
</script>

<template>
    <fieldset class="grid gap-4">
        <legend :class="hideTitle ? 'sr-only' : 'mb-4 text-base font-bold text-ink-primary'">{{ title }}</legend>

        <div v-for="(row, index) in rows" :key="index" class="grid gap-4" :class="rowColumns[row.length]">
            <label v-for="input in row" :key="input.field" class="grid gap-1.5">
                <span class="text-sm font-semibold text-ink-primary">
                    {{ input.label }}<span v-if="input.optional" class="font-normal text-ink-subtle"> (optional)</span>
                </span>
                <BaseSelect
                    v-if="input.field === 'country_code'"
                    :id="`${prefix}-${input.id}`"
                    :model-value="address.country_code ?? ''"
                    :options="countryOptions"
                    :disabled="countryDisabled"
                    option-label-key="title"
                    :autocomplete="`${autocompletePrefix} ${input.autocomplete}`"
                    :aria-invalid="Boolean(fieldError(input.field))"
                    :aria-describedby="fieldErrorDescription(input.field)"
                    @update:model-value="emit('update:field', { field: 'country_code', value: String($event) })"
                />
                <input
                    v-else
                    :id="`${prefix}-${input.id}`"
                    :value="address[input.field] ?? ''"
                    :type="input.type ?? 'text'"
                    :autocomplete="`${autocompletePrefix} ${input.autocomplete}`"
                    class="ui-field"
                    :aria-invalid="Boolean(fieldError(input.field))"
                    :aria-describedby="fieldErrorDescription(input.field)"
                    @input="onInput(input.field, $event)"
                />
                <span v-if="fieldError(input.field)" :id="fieldErrorId(input.field)" class="block text-sm text-danger-700">{{ fieldError(input.field) }}</span>
            </label>
        </div>
    </fieldset>
</template>
