<script setup lang="ts">
// The inline message box used by the account and form pages: rose for errors (announced as alerts), amber for
// notices. `dismissible` adds a close button that emits `dismiss`.
const { tone = "error", dismissible = false, dismissLabel = "Dismiss message" } = defineProps<{
    tone?: "error" | "warning"
    dismissible?: boolean
    dismissLabel?: string
}>()

const emit = defineEmits<{ dismiss: [] }>()
</script>

<template>
    <div
        class="flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm leading-6"
        :class="tone === 'error' ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-amber-200 bg-amber-50 text-amber-950'"
        :role="tone === 'error' ? 'alert' : 'status'"
    >
        <div class="min-w-0"><slot /></div>
        <button
            v-if="dismissible"
            type="button"
            class="-my-1 -mr-2 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition hover:bg-white/70 focus-visible:ring-2 focus-visible:outline-hidden"
            :class="tone === 'error' ? 'focus-visible:ring-rose-300' : 'focus-visible:ring-amber-300'"
            :aria-label="dismissLabel"
            @click="emit('dismiss')"
        >
            <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4" aria-hidden="true">
                <path
                    d="M5.22 5.22a.75.75 0 0 1 1.06 0L10 8.94l3.72-3.72a.75.75 0 1 1 1.06 1.06L11.06 10l3.72 3.72a.75.75 0 1 1-1.06 1.06L10 11.06l-3.72 3.72a.75.75 0 1 1-1.06-1.06L8.94 10 5.22 6.28a.75.75 0 0 1 0-1.06Z"
                />
            </svg>
        </button>
    </div>
</template>
