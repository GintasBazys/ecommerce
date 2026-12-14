<script setup lang="ts">
// Decorative loading ring drawn in the current text colour; set a `text-*` class to tint it.
// It is hidden from assistive tech, so pair it with visible or live-region text ("Loading…").
type SpinnerSize = "sm" | "md" | "lg"

const { size = "sm" } = defineProps<{
    size?: SpinnerSize
}>()

const SIZE_CLASSES: Record<SpinnerSize, string> = {
    sm: "h-4 w-4",
    md: "h-5 w-5",
    lg: "h-7 w-7"
}
</script>

<template>
    <span
        class="inline-flex shrink-0 animate-spin rounded-full border-2 border-current/30 border-t-current motion-reduce:animate-[spin_1.5s_linear_infinite]"
        :class="SIZE_CLASSES[size]"
        aria-hidden="true"
    ></span>
</template>
