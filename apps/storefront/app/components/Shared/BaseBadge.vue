<script setup lang="ts">
// Uppercase pill label above a dialog or panel heading ("Search", "Cookie preferences") or on a card ("Latest").
// For a plain uppercase kicker without a pill, use the `ui-eyebrow` class instead.
type BadgeTone = "accent" | "neutral" | "brand"
type BadgeSize = "sm" | "md"

const {
    tone = "accent",
    size = "sm",
    as = "span"
} = defineProps<{
    tone?: BadgeTone
    size?: BadgeSize
    as?: "span" | "p"
}>()

const TONE_CLASSES: Record<BadgeTone, string> = {
    accent: "border-accent-200/70 bg-accent-50 text-accent-900",
    neutral: "border-slate-300 bg-surface-soft text-ink-secondary",
    brand: "border-transparent bg-brand-soft text-ink-primary"
}

const SIZE_CLASSES: Record<BadgeSize, string> = {
    sm: "text-label-xs tracking-label px-3 py-1 font-semibold",
    md: "text-label-sm tracking-label min-h-9 px-4 py-2 font-bold"
}
</script>

<template>
    <component :is="as" class="inline-flex items-center rounded-full border uppercase" :class="[TONE_CLASSES[tone], SIZE_CLASSES[size]]">
        <slot />
    </component>
</template>
