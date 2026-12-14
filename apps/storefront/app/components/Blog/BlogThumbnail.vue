<script setup lang="ts">
import NuxtImage from "~/components/Shared/NuxtImage.vue"

// Post image, or a quiet branded panel with the category's initial when the post has none.
// `decorative` hides it from assistive technology when the post title sits right beside it.
const {
    src,
    alt,
    decorative = false,
    label = null,
    sizes = "160px",
    width = 480,
    height = 320,
    priority = false
} = defineProps<{
    src: string | null
    alt: string
    decorative?: boolean
    label?: string | null
    sizes?: string
    width?: number
    height?: number
    priority?: boolean
}>()

const initial = computed<string>(() => (label || alt).trim().charAt(0).toUpperCase())
</script>

<template>
    <NuxtImage
        v-if="src"
        :src="src"
        :alt="decorative ? '' : alt"
        :width="width"
        :height="height"
        :sizes="sizes"
        densities="x1 x2"
        :loading="priority ? 'eager' : 'lazy'"
        :fetchpriority="priority ? 'high' : undefined"
        decoding="async"
        class="h-full w-full object-cover transition duration-500 group-hover:scale-105 motion-reduce:transition-none"
    />
    <div
        v-else
        class="flex h-full w-full items-center justify-center bg-linear-to-br from-accent-50 via-white to-slate-100"
        :role="decorative ? undefined : 'img'"
        :aria-label="decorative ? undefined : alt"
        :aria-hidden="decorative || undefined"
    >
        <span class="font-serif text-4xl font-bold text-accent-800/40 select-none" aria-hidden="true">{{ initial }}</span>
    </div>
</template>
