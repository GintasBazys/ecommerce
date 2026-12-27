<script setup lang="ts">
import type { CustomerAddressDTO } from "@medusajs/types"
import type { AddressErrors, CountryOption, EditableAddressField, RequiredAddressField } from "~/types/checkout"

import CheckoutAddressFields from "~/components/Checkout/CheckoutAddressFields.vue"
import BaseInput from "~/components/Forms/BaseInput.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"
import { isValidPhone } from "~~/shared/validation"

const { t } = useI18n()

const model = defineModel<boolean>()
const regionStore = useRegionStore()
const { regionCountries, status } = storeToRefs(regionStore)
const isRetryingRegion = ref<boolean>(false)
const addressTitleId = useId()
const addressDescriptionId = useId()

const props = defineProps<{
    address: Partial<CustomerAddressDTO>
    title: string
}>()

const emit = defineEmits<{
    (_: "save", __: CustomerAddressDTO): void
}>()

const requiredFields: RequiredAddressField[] = [
    "first_name",
    "last_name",
    "address_1",
    "city",
    "postal_code",
    "country_code",
    "phone"
]

const errors = reactive<AddressErrors>({
    first_name: "",
    last_name: "",
    address_1: "",
    city: "",
    postal_code: "",
    country_code: "",
    phone: ""
})

const local = reactive<CustomerAddressDTO>({
    id: props.address.id || "",
    first_name: props.address.first_name || "",
    last_name: props.address.last_name || "",
    phone: props.address.phone || "",
    company: props.address.company || "",
    address_1: props.address.address_1 || "",
    address_2: props.address.address_2 || "",
    city: props.address.city || "",
    province: props.address.province || "",
    postal_code: props.address.postal_code || "",
    country_code: props.address.country_code || "",
    address_name: props.address.address_name || "",
    metadata: props.address.metadata || {},
    is_default_shipping: props.address.is_default_shipping ?? false,
    is_default_billing: props.address.is_default_billing ?? false,
    customer_id: "",
    created_at: "",
    updated_at: ""
})

function assignLocalAddress(address: Partial<CustomerAddressDTO>): void {
    Object.assign(local, {
        id: address.id || "",
        first_name: address.first_name || "",
        last_name: address.last_name || "",
        phone: address.phone || "",
        company: address.company || "",
        address_1: address.address_1 || "",
        address_2: address.address_2 || "",
        city: address.city || "",
        province: address.province || "",
        postal_code: address.postal_code || "",
        country_code: address.country_code || "",
        address_name: address.address_name || "",
        metadata: address.metadata || {},
        is_default_shipping: address.is_default_shipping ?? false,
        is_default_billing: address.is_default_billing ?? false
    })
}

watch(
    () => props.address,
    (newValue) => {
        assignLocalAddress(newValue)
        clearErrors()
    }
)

watch(model, (isOpen) => {
    if (!isOpen) {
        return
    }

    assignLocalAddress(props.address)
    clearErrors()
})

const countries = computed<CountryOption[]>(() =>
    regionCountries.value
        .filter((country) => Boolean(country.iso_2))
        .map((country) => ({ iso_2: String(country.iso_2), display_name: country.display_name ?? undefined }))
)

function updateField({ field, value }: { field: EditableAddressField; value: string }): void {
    local[field] = value

    if (field !== "address_2" && field !== "province" && errors[field]) {
        errors[field] = ""
    }
}

const isRegionLoading = computed<boolean>(() => status.value === "idle" || status.value === "loading")
const isRegionReady = computed<boolean>(() => status.value === "ready")
const isRegionError = computed<boolean>(() => status.value === "error")

onMounted(async () => {
    if (status.value === "idle") {
        await regionStore.fetchRegion()
    }
})

async function retryRegion(): Promise<void> {
    if (isRetryingRegion.value) {
        return
    }

    isRetryingRegion.value = true
    await regionStore.fetchRegion()
    isRetryingRegion.value = false
}

function close(): void {
    model.value = false
}

function clearErrors(): void {
    for (const field of requiredFields) {
        errors[field] = ""
    }
}

function getFieldValue(field: RequiredAddressField): string {
    return String(local[field] ?? "").trim()
}

function validate(): boolean {
    clearErrors()

    for (const field of requiredFields) {
        errors[field] = getFieldValue(field) ? "" : t("validation.required")
    }

    if (getFieldValue("phone") && !isValidPhone(getFieldValue("phone"))) {
        errors.phone = t("api.address.phone")
    }

    return !Object.values(errors).some(Boolean)
}

function getTrimmedAddress(): CustomerAddressDTO {
    return {
        ...local,
        first_name: String(local.first_name ?? "").trim(),
        last_name: String(local.last_name ?? "").trim(),
        phone: String(local.phone ?? "").trim(),
        company: String(local.company ?? "").trim(),
        address_1: String(local.address_1 ?? "").trim(),
        address_2: String(local.address_2 ?? "").trim(),
        city: String(local.city ?? "").trim(),
        province: String(local.province ?? "").trim(),
        postal_code: String(local.postal_code ?? "").trim(),
        country_code: String(local.country_code ?? "").trim().toLowerCase(),
        address_name: String(local.address_name ?? "").trim()
    }
}

function save(): void {
    if (!validate()) {
        return
    }

    emit("save", getTrimmedAddress())
}
</script>

<template>
    <BaseModal
        v-model="model"
        :title-id="addressTitleId"
        :description-id="addressDescriptionId"
        :close-label="$t('address.closeForm')"
        mobile-mode="sheet"
        size="lg"
        content-class="px-5 pt-5 pb-5 sm:px-7 sm:pt-6 sm:pb-6"
    >
        <div class="pr-12">
            <h2 :id="addressTitleId" class="text-xl font-bold text-ink-primary sm:text-2xl">{{ title }}</h2>
            <p :id="addressDescriptionId" class="mt-1 text-sm leading-6 text-ink-muted">{{ $t("address.formHint") }}</p>
        </div>

        <form class="mt-5 grid gap-4" novalidate @submit.prevent="save">
            <CheckoutAddressFields
                :title="$t('address.title')"
                hide-title
                prefix="address"
                autocomplete-prefix="section-account"
                :address="local"
                :errors="errors"
                :countries="countries"
                :country-disabled="!isRegionReady"
                @update:field="updateField"
            />

            <p v-if="isRegionLoading" class="text-sm leading-6 text-ink-subtle" role="status">
                {{ $t("errors.region.loadingCountries") }}
            </p>
            <div v-else-if="isRegionError" class="grid justify-items-start gap-2" role="status">
                <p class="text-sm leading-6 text-danger-700">{{ $t("errors.region.deliveryCountries") }}</p>
                <BaseButton type="button" variant="secondary" :loading="isRetryingRegion" @click="retryRegion">
                    {{ isRetryingRegion ? $t("errors.region.tryingAgain") : $t("errors.region.retry") }}
                </BaseButton>
            </div>

            <div class="grid gap-4 sm:grid-cols-2">
                <BaseInput
                    id="address-company"
                    :model-value="local.company ?? ''"
                    :label="$t('address.company')" optional type="text" autocomplete="section-account organization"
                    @update:model-value="local.company = $event"
                />
                <BaseInput
                    id="address-label"
                    :model-value="local.address_name ?? ''"
                    :label="$t('address.label')" optional :placeholder="$t('address.labelPlaceholder')"
                    type="text"
                    autocomplete="off"
                    @update:model-value="local.address_name = $event"
                />
            </div>

            <fieldset class="grid gap-1">
                <legend class="ui-label mb-1">{{ $t("address.useAsDefault") }}</legend>
                <label class="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink-secondary">
                    <input v-model="local.is_default_shipping" type="checkbox" class="h-5 w-5 shrink-0 rounded accent-accent-600" />
                    {{ $t("address.defaultShippingAddress") }}
                </label>
                <label class="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-ink-secondary">
                    <input v-model="local.is_default_billing" type="checkbox" class="h-5 w-5 shrink-0 rounded accent-accent-600" />
                    {{ $t("address.defaultBillingAddress") }}
                </label>
            </fieldset>

            <div class="flex flex-col gap-3 border-t border-slate-200 pt-5 sm:flex-row sm:justify-end">
                <BaseButton type="button" variant="secondary" @click="close">{{ $t("common.cancel") }}</BaseButton>
                <BaseButton type="submit" variant="accent" class="px-6" :disabled="!isRegionReady">{{ $t("common.save") }}</BaseButton>
            </div>
        </form>
    </BaseModal>
</template>
