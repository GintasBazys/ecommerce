<script setup lang="ts">
import type { LocationItem } from "~/types/navigation"

import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"
import BaseSelect from "~/components/Shared/BaseSelect.vue"

const { t } = useI18n()

// Countries shown as one-tap chips; the rest are in the select below them.
const QUICK_PICK_COUNT = 5

const props = defineProps<{
    open: boolean
    countries: LocationItem[]
    selectedCountry: string
    saving: boolean
}>()

const emit = defineEmits<{
    close: []
    save: [value: string]
}>()

const titleId = useId()
const descriptionId = useId()
const draftCountry = ref<string>(props.selectedCountry)

const quickPicks = computed<LocationItem[]>(() => props.countries.slice(0, QUICK_PICK_COUNT))
const otherCountries = computed<LocationItem[]>(() => props.countries.slice(QUICK_PICK_COUNT))

const dialogModel = computed<boolean>({
    get: () => props.open,
    set: (value) => {
        if (!value) {
            emit("close")
        }
    }
})

// The select always shows the draft; a chip-only country keeps a neutral placeholder there.
const otherSelectValue = computed<string>({
    get: () => (otherCountries.value.some((country) => country.value === draftCountry.value) ? draftCountry.value : ""),
    set: (value) => {
        if (value) {
            draftCountry.value = value
        }
    }
})

const otherSelectOptions = computed<LocationItem[]>(() => [{ title: t("header.chooseACountry"), value: "" }, ...otherCountries.value])

watch(
    () => props.open,
    (opened) => {
        if (opened) {
            draftCountry.value = props.selectedCountry
        }
    }
)

function save(): void {
    if (!draftCountry.value) {
        return
    }

    if (draftCountry.value === props.selectedCountry) {
        emit("close")
        return
    }

    emit("save", draftCountry.value)
}
</script>

<template>
    <BaseModal v-model="dialogModel" :title-id="titleId" :description-id="descriptionId" :close-label="$t('header.closeCountry')" size="sm" mobile-mode="sheet">
        <div class="p-6 sm:p-7">
            <h2 :id="titleId" class="pr-10 text-xl font-semibold tracking-tight text-ink-primary">{{ $t("header.countryTitle") }}</h2>
            <p :id="descriptionId" class="mt-3 text-sm leading-6 text-ink-muted">
                {{ $t("header.countryDescription") }}
            </p>

            <fieldset class="mt-5">
                <legend class="sr-only">{{ $t("header.popularCountries") }}</legend>
                <div class="flex flex-wrap gap-2">
                    <label v-for="country in quickPicks" :key="country.value" class="cursor-pointer">
                        <input v-model="draftCountry" type="radio" name="shipping-country" :value="country.value" class="peer sr-only" />
                        <span
                            class="inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold transition peer-focus-visible:ring-2 peer-focus-visible:ring-focus"
                            :class="
                                draftCountry === country.value
                                    ? 'border-slate-900 bg-white text-ink-primary ring-1 ring-slate-900'
                                    : 'border-slate-300 text-ink-muted hover:border-slate-400 hover:text-ink-primary'
                            "
                        >
                            {{ country.title }}
                        </span>
                    </label>
                </div>
            </fieldset>

            <label v-if="otherCountries.length" class="mt-5 block">
                <span class="mb-2 block text-sm font-medium text-slate-800">{{ $t("header.otherCountries") }}</span>
                <BaseSelect v-model="otherSelectValue" :options="otherSelectOptions" option-label-key="title" />
            </label>

            <div class="mt-7 flex justify-end">
                <BaseButton type="button" variant="accent" class="min-h-11 px-8" :disabled="!draftCountry" :loading="saving" @click="save">
                    {{ $t("common.save") }}
                </BaseButton>
            </div>
        </div>
    </BaseModal>
</template>
