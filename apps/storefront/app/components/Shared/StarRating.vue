<script setup lang="ts">
// Five stars filled to the nearest half; screen readers get the rating as text instead.
const { rating, size = "sm" } = defineProps<{
    rating: number
    size?: "sm" | "md" | "lg"
}>()

const sizeClass = computed<string>(() => ({ sm: "h-4 w-4", md: "h-5 w-5", lg: "h-6 w-6" })[size])
const rounded = computed<number>(() => Math.round(Math.min(Math.max(rating, 0), 5) * 2) / 2)

function fill(star: number): "full" | "half" | "empty" {
    return rounded.value >= star ? "full" : rounded.value >= star - 0.5 ? "half" : "empty"
}

const STAR = "M10 1.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.5 7.7l5.9-.9L10 1.5z"
const gradientId = useId()
</script>

<template>
    <span class="inline-flex items-center gap-0.5" role="img" :aria-label="$t('reviews.rated', { rating: $n(rating, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })">
        <svg v-for="star in 5" :key="star" viewBox="0 0 20 20" :class="sizeClass" aria-hidden="true">
            <defs v-if="fill(star) === 'half'">
                <linearGradient :id="`${gradientId}-${star}`">
                    <stop offset="50%" stop-color="currentColor" class="text-accent-500" />
                    <stop offset="50%" stop-color="currentColor" class="text-slate-200" />
                </linearGradient>
            </defs>
            <path
                :d="STAR"
                :fill="fill(star) === 'half' ? `url(#${gradientId}-${star})` : 'currentColor'"
                :class="fill(star) === 'full' ? 'text-accent-500' : 'text-slate-200'"
            />
        </svg>
    </span>
</template>
