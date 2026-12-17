<script setup lang="ts">
// The compact page heading used across the storefront: an accent bar, the h1 (with "· Page N" on later
// pages of a listing) and an optional intro. Extra lines such as dates or actions go in the default slot.
const { title, intro = "", page = 1, tone = "accent" } = defineProps<{
    title: string
    intro?: string
    page?: number
    tone?: "accent" | "danger"
}>()
</script>

<template>
    <header class="mb-6 grid gap-2 sm:mb-8">
        <span class="h-1 w-10 rounded-full" :class="tone === 'danger' ? 'bg-danger-600' : 'bg-accent-500'" aria-hidden="true"></span>
        <h1 class="text-3xl leading-tight font-bold tracking-tight text-ink-primary sm:text-4xl">
            {{ title }}
            <span v-if="page > 1" class="text-slate-400"> · {{ $t("pagination.page", { page }) }}</span>
        </h1>
        <p v-if="intro" class="max-w-2xl text-base leading-7 text-ink-muted">{{ intro }}</p>
        <slot />
    </header>
</template>
