<script setup lang="ts">
// An inline message box: danger for errors (announced as alerts), warning for
// notices, success for confirmations. `dismissible` adds a close button that emits `dismiss`.
type AlertTone = "error" | "warning" | "success"

const { tone = "error", dismissible = false, dismissLabel = undefined } = defineProps<{
    tone?: AlertTone
    dismissible?: boolean
    dismissLabel?: string
}>()

const emit = defineEmits<{ dismiss: [] }>()

const TONE_CLASSES: Record<AlertTone, { box: string; focus: string }> = {
    error: { box: "border-danger-200 bg-danger-50 text-danger-700", focus: "focus-visible:ring-danger-300" },
    warning: { box: "border-warning-200 bg-warning-50 text-warning-950", focus: "focus-visible:ring-focus" },
    success: { box: "border-success-200 bg-success-50 text-success-800", focus: "focus-visible:ring-success-300" }
}
</script>

<template>
    <div
        class="flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm leading-6"
        :class="TONE_CLASSES[tone].box"
        :role="tone === 'error' ? 'alert' : 'status'"
    >
        <div class="min-w-0"><slot /></div>
        <button
            v-if="dismissible"
            type="button"
            class="-my-1 -mr-2 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition hover:bg-white/70 focus-visible:ring-2 focus-visible:outline-hidden"
            :class="TONE_CLASSES[tone].focus"
            :aria-label="dismissLabel ?? $t('common.dismissMessage')"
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
