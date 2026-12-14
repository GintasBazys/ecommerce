<script setup lang="ts">
import { computed } from "vue"

import type { NormalizedSelectOption, OptionValue, SelectOption } from "~/types/forms"

defineOptions({
    inheritAttrs: false
})

const { options, optionLabelKey = "label", optionValueKey = "value" } = defineProps<{
    options: SelectOption[]
    optionLabelKey?: "label" | "text" | "title"
    optionValueKey?: "value"
}>()
const model = defineModel<OptionValue>({ required: true })

const normalizedOptions = computed<NormalizedSelectOption[]>(() =>
    options.map((option, index) => ({
        key: `${String(option[optionValueKey] ?? index)}-${index}`,
        value: option[optionValueKey] ?? "",
        label: option[optionLabelKey] ?? option.label ?? option.text ?? option.title ?? "",
        disabled: option.disabled ?? false
    }))
)

const arrowBackgroundStyle = {
    backgroundImage:
        "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none'%3E%3Cpath d='M5 7.5 10 12.5 15 7.5' stroke='%23475569' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")",
    backgroundRepeat: "no-repeat",
    backgroundPosition: "right 0.9rem center",
    backgroundSize: "0.95rem 0.95rem"
} as const
</script>

<template>
    <select
        v-model="model"
        class="focus:border-accent-400 focus:ring-accent-100 shadow-card h-11 w-full appearance-none rounded-2xl border border-slate-300 bg-gradient-to-b from-white to-slate-50 px-4 pr-10 text-sm font-medium text-ink-primary outline-hidden transition focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:opacity-70"
        :style="arrowBackgroundStyle"
        v-bind="$attrs"
    >
        <option v-for="option in normalizedOptions" :key="option.key" :value="option.value" :disabled="option.disabled">
            {{ option.label }}
        </option>
    </select>
</template>
