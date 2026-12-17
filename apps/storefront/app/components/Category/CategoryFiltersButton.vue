<script setup lang="ts">
// Opens the filter drawer below the lg breakpoint, where the sidebar is hidden.
defineProps<{
    activeFilterCount: number
}>()
</script>

<template>
    <button
        type="button"
        class="inline-flex h-11 items-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-ink-primary transition hover:border-slate-400 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden lg:hidden"
        aria-haspopup="dialog"
    >
        <svg viewBox="0 0 20 20" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <path d="M3 5H17" stroke-linecap="round" />
            <path d="M6 10H14" stroke-linecap="round" />
            <path d="M8 15H12" stroke-linecap="round" />
        </svg>
        {{ $t("listing.filters") }}
        <span v-if="activeFilterCount" class="inline-flex min-w-5 items-center justify-center rounded-full bg-slate-950 px-1.5 text-xs leading-5 font-bold text-white">
            {{ activeFilterCount }}<span class="sr-only"> {{ $t("listing.active") }}</span>
        </span>
    </button>
</template>
