<script setup lang="ts">
// Previous/next control shown over a homepage carousel from the sm breakpoint; the parent positions it.
defineProps<{
    direction: "previous" | "next"
    controls: string
    label: string
}>()
</script>

<template>
    <button
        type="button"
        class="absolute top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow-md ring-1 ring-slate-200 transition hover:bg-white focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden sm:inline-flex"
        :aria-controls="controls"
        :aria-label="label"
    >
        <svg viewBox="0 0 20 20" fill="currentColor" class="h-5 w-5" aria-hidden="true">
            <path
                v-if="direction === 'previous'"
                fill-rule="evenodd"
                d="M12.79 5.23a.75.75 0 0 1-.02 1.06L8.83 10l3.94 3.71a.75.75 0 1 1-1.04 1.08l-4.5-4.25a.75.75 0 0 1 0-1.08l4.5-4.25a.75.75 0 0 1 1.06.02Z"
                clip-rule="evenodd"
            />
            <path
                v-else
                fill-rule="evenodd"
                d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.17 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Z"
                clip-rule="evenodd"
            />
        </svg>
    </button>
</template>
