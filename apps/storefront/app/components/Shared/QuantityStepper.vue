<script setup lang="ts">
const { t } = useI18n()
// A minus / number / plus quantity control as a v-model. The number can also be typed; it is committed on
// change (blur or Enter) and clamped to the allowed range.
const { label = "", min = 1, max = Number.POSITIVE_INFINITY } = defineProps<{
    // What the quantity is for, e.g. the product title; added to the control labels.
    label?: string
    min?: number
    max?: number
}>()

const quantity = defineModel<number>({ required: true })

// Control names with the item they are for, when there is one ("Quantity for Yoga Pants").
function controlLabel(key: string): string {
    return label ? t(`quantity.${key}For`, { label }) : t(`quantity.${key}`)
}

function clamp(value: number): number {
    return Math.min(max, Math.max(min, Math.round(value)))
}

function onChange(event: Event): void {
    const input = event.target instanceof HTMLInputElement ? event.target : null
    const value = Number(input?.value)
    const next = Number.isFinite(value) && input?.value !== "" ? clamp(value) : quantity.value

    quantity.value = next
    if (input) {
        input.value = String(next)
    }
}
</script>

<template>
    <div
        class="inline-flex h-10 items-center rounded-lg border border-slate-300 bg-white focus-within:border-slate-950"
        role="group"
        :aria-label="controlLabel('quantity')"
    >
        <button
            type="button"
            class="h-full w-10 rounded-l-lg text-lg text-ink-secondary hover:text-ink-primary focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="quantity <= min"
            :aria-label="controlLabel('decrease')"
            @click="quantity = clamp(quantity - 1)"
        >
            −
        </button>
        <input
            :value="quantity"
            type="number"
            inputmode="numeric"
            :min="min"
            :max="Number.isFinite(max) ? max : undefined"
            class="h-full w-10 [appearance:textfield] border-0 bg-transparent p-0 text-center text-base font-semibold text-ink-primary outline-hidden focus-visible:ring-2 focus-visible:ring-focus sm:text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            :aria-label="controlLabel('quantity')"
            @change="onChange"
        />
        <button
            type="button"
            class="h-full w-10 rounded-r-lg text-lg text-ink-secondary hover:text-ink-primary focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="quantity >= max"
            :aria-label="controlLabel('increase')"
            @click="quantity = clamp(quantity + 1)"
        >
            +
        </button>
    </div>
</template>
