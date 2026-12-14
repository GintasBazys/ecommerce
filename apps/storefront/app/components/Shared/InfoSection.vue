<script setup lang="ts">
// One white content block of an info page; the id is the target of the side rail's "On this page" links.
const { id, title } = defineProps<{
    id: string
    title: string
}>()
</script>

<template>
    <section :id="id" class="scroll-mt-44 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7" :aria-labelledby="`${id}-heading`">
        <h2 :id="`${id}-heading`" class="text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">{{ title }}</h2>
        <div class="mt-4">
            <slot />
        </div>
    </section>
</template>
