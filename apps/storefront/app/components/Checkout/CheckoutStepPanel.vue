<script setup lang="ts">
// One checkout step as a white panel: the open step shows its form (default slot), a finished step collapses
// to a compact row with what was entered (`summary` slot) and an optional Edit button, and a later step shows
// only its number and title.
const { step, title, state, editable = false, editLabel = "" } = defineProps<{
    step: number
    title: string
    state: "current" | "complete" | "upcoming"
    editable?: boolean
    editLabel?: string
}>()

const emit = defineEmits<{ edit: [] }>()
const headingId = useId()
const panelRef = useTemplateRef<HTMLElement>("panelRef")
const headingRef = useTemplateRef<HTMLElement>("headingRef")

// When a step opens after the previous one is saved or reopened with Edit, the page would otherwise stay
// where the old form was (often at the footer), so the step is scrolled to and its heading focused.
watch(
    () => state,
    async (next, previous) => {
        if (next !== "current" || previous === "current" || !import.meta.client) {
            return
        }

        await nextTick()
        const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        panelRef.value?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" })
        headingRef.value?.focus({ preventScroll: true })
    }
)
</script>

<template>
    <section
        ref="panelRef"
        class="scroll-mt-[calc(var(--site-header-offset,64px)+1rem)] rounded-2xl border border-slate-200"
        :class="state === 'upcoming' ? 'bg-surface-soft' : 'bg-white'"
        :aria-labelledby="headingId"
        :aria-current="state === 'current' ? 'step' : undefined"
    >
        <div class="flex items-center gap-3 px-5 py-4 sm:px-6" :class="state === 'current' ? 'pb-0' : ''">
            <span
                class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-bold"
                :class="{
                    'bg-slate-950 text-white': state === 'current',
                    'bg-success-600 text-white': state === 'complete',
                    'border border-slate-300 text-ink-subtle': state === 'upcoming'
                }"
                aria-hidden="true"
            >
                <svg v-if="state === 'complete'" viewBox="0 0 20 20" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="2.2">
                    <path d="m5 10.5 3.2 3.2L15 7" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <template v-else>{{ step }}</template>
            </span>

            <div class="min-w-0 flex-1">
                <h2 :id="headingId" ref="headingRef" tabindex="-1" class="text-base font-bold outline-hidden sm:text-lg" :class="state === 'upcoming' ? 'text-ink-subtle' : 'text-ink-primary'">
                    <span class="sr-only">{{ $t("checkout.step", { step }) }} </span>{{ title }}
                    <span v-if="state === 'complete'" class="sr-only"> {{ $t("checkout.completed") }}</span>
                </h2>
                <div v-if="state === 'complete' && $slots.summary" class="mt-0.5 text-sm text-ink-muted">
                    <slot name="summary" />
                </div>
            </div>

            <button
                v-if="state === 'complete' && editable"
                type="button"
                class="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-ink-primary underline underline-offset-2 hover:text-accent-900 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                @click="emit('edit')"
            >
                {{ $t("common.edit") }}<span v-if="editLabel" class="sr-only"> {{ editLabel }}</span>
            </button>
        </div>

        <div v-if="state === 'current'" class="px-5 pt-4 pb-5 sm:px-6 sm:pb-6">
            <slot />
        </div>
    </section>
</template>
