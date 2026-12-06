<script setup lang="ts">
// One collapsible group in the filter list. Every group starts open; the shopper can collapse the ones they do not need.
const { title } = defineProps<{
    title: string
}>()

const open = ref<boolean>(true)

// The panel can be mounted twice (sidebar and drawer), so ids must be unique per instance.
const contentId = useId()
</script>

<template>
    <section class="border-t border-slate-200 first:border-t-0">
        <h3>
            <button
                type="button"
                class="flex min-h-12 w-full items-center justify-between gap-3 py-3 text-left text-sm font-semibold text-slate-950 focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden"
                :aria-expanded="open"
                :aria-controls="contentId"
                @click="open = !open"
            >
                {{ title }}
                <svg
                    viewBox="0 0 20 20"
                    fill="none"
                    class="h-4 w-4 shrink-0 text-slate-500 transition-transform motion-reduce:transition-none"
                    :class="open ? 'rotate-180' : ''"
                    stroke="currentColor"
                    stroke-width="1.8"
                    aria-hidden="true"
                >
                    <path d="M5 7.5 10 12.5 15 7.5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
            </button>
        </h3>
        <div v-show="open" :id="contentId" class="pb-4">
            <slot />
        </div>
    </section>
</template>
