<script setup lang="ts">
import type { InfoQuestion } from "~/types/info-page"

const { items } = defineProps<{
    items: InfoQuestion[]
}>()
</script>

<template>
    <div class="divide-y divide-slate-200 border-y border-slate-200">
        <details v-for="item in items" :key="item.question" class="group">
            <summary
                class="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left font-semibold text-ink-primary hover:text-accent-900 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden [&::-webkit-details-marker]:hidden"
            >
                <span>{{ item.question }}</span>
                <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    class="h-4 w-4 shrink-0 text-ink-subtle transition-transform group-open:rotate-180 motion-reduce:transition-none"
                    stroke="currentColor"
                    stroke-width="2"
                    aria-hidden="true"
                >
                    <path d="m5 8 5 5 5-5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
            </summary>
            <p class="max-w-measure pb-4 text-base leading-7 text-ink-muted">{{ item.answer }}</p>
        </details>
    </div>
</template>
