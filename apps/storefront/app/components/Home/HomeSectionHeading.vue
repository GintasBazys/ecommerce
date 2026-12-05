<script setup lang="ts">
defineProps<{
    id: string
    title: string
    linkTo?: string
    linkLabel?: string
}>()
</script>

<template>
    <div class="mb-4 flex items-end justify-between gap-4">
        <h2 :id="id" class="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">{{ title }}</h2>
        <div class="flex items-center gap-2">
            <slot />
            <NuxtLink
                v-if="linkTo && linkLabel"
                :to="linkTo"
                class="inline-flex min-h-10 items-center gap-1 text-sm font-semibold whitespace-nowrap text-amber-900 hover:underline focus-visible:underline focus-visible:outline-hidden"
            >
                {{ linkLabel }}
                <span aria-hidden="true">→</span>
            </NuxtLink>
        </div>
    </div>
</template>
