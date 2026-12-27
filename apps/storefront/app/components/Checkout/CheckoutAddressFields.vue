<script setup lang="ts">
import type { AddressErrors, CountryOption, EditableAddressField } from "~/types/checkout"

import BaseInput from "~/components/Forms/BaseInput.vue"
import FormField from "~/components/Forms/FormField.vue"
import BaseSelect from "~/components/Shared/BaseSelect.vue"
import { countryName } from "~/utils/countryName"

const { t } = useI18n()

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
    { title: t("address.selectCountry"), value: "" },
    ...props.countries.map((country) => ({
        title: countryName(country.iso_2, country.display_name),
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
        { field: "first_name", id: "first-name", label: t("common.firstName"), autocomplete: "given-name" },
        { field: "last_name", id: "last-name", label: t("common.lastName"), autocomplete: "family-name" }
    ],
    [{ field: "address_1", id: "address-1", label: t("address.line1"), autocomplete: "address-line1" }],
    [{ field: "address_2", id: "address-2", label: t("address.line2"), autocomplete: "address-line2", optional: true }],
    [
        { field: "postal_code", id: "postal-code", label: t("address.postalCode"), autocomplete: "postal-code" },
        { field: "city", id: "city", label: t("address.city"), autocomplete: "address-level2" },
        { field: "province", id: "province", label: t("address.province"), autocomplete: "address-level1", optional: true }
    ],
    [
        { field: "country_code", id: "country", label: t("header.country"), autocomplete: "country" },
        { field: "phone", id: "phone", label: t("common.phone"), autocomplete: "tel", type: "tel" }
    ]
]
const rowColumns: Record<number, string> = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3" }

function fieldError(field: EditableAddressField): string {
    const errors: Partial<Record<EditableAddressField, string>> = props.errors
    return errors[field] || ""
}

</script>

<template>
    <fieldset class="grid gap-4">
        <legend :class="hideTitle ? 'sr-only' : 'mb-4 text-base font-bold text-ink-primary'">{{ title }}</legend>

        <div v-for="(row, index) in rows" :key="index" class="grid gap-4" :class="rowColumns[row.length]">
            <template v-for="input in row" :key="input.field">
                <FormField
                    v-if="input.field === 'country_code'"
                    :id="`${prefix}-${input.id}`"
                    v-slot="field"
                    :label="input.label"
                    :error="fieldError(input.field)"
                >
                    <BaseSelect
                        :id="field.id"
                        :model-value="address.country_code ?? ''"
                        :options="countryOptions"
                        :disabled="countryDisabled"
                        option-label-key="title"
                        :autocomplete="`${autocompletePrefix} ${input.autocomplete}`"
                        :aria-invalid="field.invalid"
                        :aria-describedby="field.describedBy"
                        @update:model-value="emit('update:field', { field: 'country_code', value: String($event) })"
                    />
                </FormField>
                <BaseInput
                    v-else
                    :id="`${prefix}-${input.id}`"
                    :model-value="address[input.field] ?? ''"
                    :label="input.label"
                    :optional="input.optional"
                    :error="fieldError(input.field)"
                    :type="input.type ?? 'text'"
                    :autocomplete="`${autocompletePrefix} ${input.autocomplete}`"
                    @update:model-value="emit('update:field', { field: input.field, value: $event })"
                />
            </template>
        </div>
    </fieldset>
</template>
