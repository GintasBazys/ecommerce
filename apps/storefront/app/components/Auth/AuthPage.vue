<script setup lang="ts">
import PageHeader from "~/components/Shared/PageHeader.vue"

// Shell for the sign-in, registration and password pages: the blog's compact header over a white form card,
// with an optional side panel (e.g. "New customer?") and a line under the card for the switch link.
const { title, intro = "" } = defineProps<{
    title: string
    intro?: string
}>()
</script>

<template>
    <div class="bg-surface-soft px-4 pt-8 pb-16 sm:px-6 sm:pt-12">
        <div class="mx-auto w-full" :class="$slots.aside ? 'max-w-4xl' : 'max-w-md'">
            <PageHeader :title="title" :intro="intro" />

            <div class="grid gap-6" :class="$slots.aside ? 'md:grid-cols-[minmax(0,1fr)_20rem] md:items-start' : ''">
                <div>
                    <div class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
                        <slot />
                    </div>
                    <p v-if="$slots.footer" class="mt-5 text-center text-sm text-ink-muted">
                        <slot name="footer" />
                    </p>
                </div>

                <aside v-if="$slots.aside" class="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
                    <slot name="aside" />
                </aside>
            </div>
        </div>
    </div>
</template>
