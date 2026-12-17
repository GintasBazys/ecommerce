<script setup lang="ts">
import type { CategoryPriceBounds, CategoryPriceSelection } from "~/types/category-listing"

import { formatPrice } from "~/utils/formatPrice"

const { t } = useI18n()

type PricePreset = {
    id: string
    label: string
    min: number | null
    max: number | null
}

const { bounds } = defineProps<{
    bounds: CategoryPriceBounds
}>()

// Both ends are one model, so a preset or a swapped range is applied in one update.
const price = defineModel<CategoryPriceSelection>("price", { required: true })

// Three ranges splitting the listing's price span into thirds; none when the span is too narrow.
const pricePresets = computed<PricePreset[]>(() => {
    const { min, max, currencyCode } = bounds
    const span = max - min
    const firstBreak = Math.floor(min + span / 3)
    const secondBreak = Math.ceil(min + (span * 2) / 3)

    if (span < 3 || firstBreak <= min || secondBreak >= max || firstBreak >= secondBreak) {
        return []
    }

    return [
        { id: "price-low", label: t("listing.price.under", { price: formatPrice(firstBreak, currencyCode) }), min: null, max: firstBreak },
        { id: "price-mid", label: `${formatPrice(firstBreak, currencyCode)} – ${formatPrice(secondBreak, currencyCode)}`, min: firstBreak, max: secondBreak },
        { id: "price-high", label: t("listing.price.over", { price: formatPrice(secondBreak, currencyCode) }), min: secondBreak, max: null }
    ]
})

// Whole amounts only, rounded outwards so a typed bound never excludes a product it should include.
function parseInputValue(input: HTMLInputElement, round: (value: number) => number): number | null {
    const value = input.value === "" ? Number.NaN : Number(input.value)
    return Number.isFinite(value) && value >= 0 ? round(value) : null
}

// Applies a typed bound, then shows what was applied: a rejected value (such as -5) is cleared from the
// field, and a rounded or swapped one is shown as it now stands.
function commitInput(event: Event, bound: "min" | "max"): void {
    if (!(event.target instanceof HTMLInputElement)) {
        return
    }

    const input = event.target

    const range =
        bound === "min" ? toRange(parseInputValue(input, Math.floor), price.value.max) : toRange(price.value.min, parseInputValue(input, Math.ceil))
    if (range.min !== price.value.min || range.max !== price.value.max) {
        price.value = range
    }

    // The model catches up a render later, so show the applied value now: a rejected entry is cleared and a
    // rounded or swapped one appears as it was applied.
    input.value = String((bound === "min" ? range.min : range.max) ?? "")
}

// A reversed range (min above max) is swapped rather than sent as-is.
function toRange(min: number | null, max: number | null): CategoryPriceSelection {
    return min !== null && max !== null && min > max ? { min: max, max: min } : { min, max }
}

function isPresetSelected(preset: PricePreset): boolean {
    return price.value.min === preset.min && price.value.max === preset.max
}

// Choosing the selected preset again clears it.
function applyPreset(preset: PricePreset): void {
    price.value = isPresetSelected(preset) ? { min: null, max: null } : { min: preset.min, max: preset.max }
}
</script>

<template>
    <div class="grid gap-3">
        <div class="grid grid-cols-2 gap-2">
            <label class="grid min-w-0 gap-1 text-xs font-medium text-ink-muted">
                {{ $t("listing.price.min", { currency: bounds.currencyCode }) }}
                <input
                    :value="price.min ?? ''"
                    type="number"
                    inputmode="numeric"
                    min="0"
                    :placeholder="String(Math.floor(bounds.min))"
                    class="ui-field min-h-10 min-w-0 px-3"
                    @change="commitInput($event, 'min')"
                />
            </label>
            <label class="grid min-w-0 gap-1 text-xs font-medium text-ink-muted">
                {{ $t("listing.price.max", { currency: bounds.currencyCode }) }}
                <input
                    :value="price.max ?? ''"
                    type="number"
                    inputmode="numeric"
                    min="0"
                    :placeholder="String(Math.ceil(bounds.max))"
                    class="ui-field min-h-10 min-w-0 px-3"
                    @change="commitInput($event, 'max')"
                />
            </label>
        </div>

        <ul v-if="pricePresets.length" class="flex flex-wrap gap-2" :aria-label="$t('listing.price.ranges')">
            <li v-for="preset in pricePresets" :key="preset.id">
                <button
                    type="button"
                    class="inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                    :class="isPresetSelected(preset) ? 'border-slate-950 bg-slate-950 text-white' : 'border-slate-300 bg-white text-ink-secondary hover:border-slate-400'"
                    :aria-pressed="isPresetSelected(preset)"
                    @click="applyPreset(preset)"
                >
                    {{ preset.label }}
                </button>
            </li>
        </ul>
    </div>
</template>
