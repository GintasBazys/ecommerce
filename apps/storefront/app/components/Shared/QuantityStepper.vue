<script setup lang="ts">
// The minus / number / plus control from the product buy box, as a reusable v-model. The number can also be
// typed; it is committed on change (blur or Enter) and clamped to the allowed range.
const { label = "", min = 1, max = Number.POSITIVE_INFINITY, disabled = false, size = "md" } = defineProps<{
    // What the quantity is for, e.g. the product title; added to the control labels.
    label?: string
    min?: number
    max?: number
    disabled?: boolean
    size?: "sm" | "md"
}>()

const quantity = defineModel<number>({ required: true })

const suffix = computed<string>(() => (label ? ` for ${label}` : ""))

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
        class="inline-flex items-center rounded-lg border border-slate-300 bg-white focus-within:border-slate-950"
        :class="size === 'sm' ? 'h-10' : 'h-12'"
        role="group"
        :aria-label="`Quantity${suffix}`"
    >
        <button
            type="button"
            class="h-full w-10 rounded-l-lg text-lg text-slate-700 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="disabled || quantity <= min"
            :aria-label="`Decrease quantity${suffix}`"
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
            class="h-full w-10 [appearance:textfield] border-0 bg-transparent p-0 text-center text-base font-semibold text-slate-950 outline-hidden focus-visible:ring-2 focus-visible:ring-amber-300 sm:text-sm [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            :disabled="disabled"
            :aria-label="`Quantity${suffix}`"
            @change="onChange"
        />
        <button
            type="button"
            class="h-full w-10 rounded-r-lg text-lg text-slate-700 hover:text-slate-950 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden disabled:cursor-not-allowed disabled:opacity-40"
            :disabled="disabled || quantity >= max"
            :aria-label="`Increase quantity${suffix}`"
            @click="quantity = clamp(quantity + 1)"
        >
            +
        </button>
    </div>
</template>
