<script setup lang="ts">
import type { HomeSeoContent } from "~~/shared/home-content"

defineProps<{
    content: HomeSeoContent
}>()

const contentId = useId()
const contentRef = useTemplateRef<HTMLElement>("contentRef")
const expanded = ref<boolean>(false)
// Assume the text is long until measured, so the toggle is in the server-rendered HTML.
const overflows = ref<boolean>(true)

function measure(): void {
    const element = contentRef.value

    if (element && !expanded.value) {
        overflows.value = element.scrollHeight > element.clientHeight + 1
    }
}

onMounted(measure)
</script>

<template>
    <section class="border-t border-slate-200 bg-white" aria-labelledby="home-seo-heading">
        <div class="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
            <h1 id="home-seo-heading" class="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">{{ content.heading }}</h1>
            <!-- The full text stays in the DOM while collapsed so search engines index it. -->
            <div
                :id="contentId"
                ref="contentRef"
                class="home-seo-content relative mt-3 text-sm leading-6 text-slate-700"
                :class="expanded ? '' : 'max-h-36 overflow-hidden'"
            >
                <!-- eslint-disable vue/no-v-html -->
                <!-- Sanitized by the backend on save and again by the /api/home-content server route. -->
                <div v-html="content.content_html"></div>
                <!-- eslint-enable vue/no-v-html -->
                <div
                    v-if="!expanded && overflows"
                    class="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-linear-to-t from-white to-transparent"
                    aria-hidden="true"
                ></div>
            </div>
            <button
                v-if="overflows"
                type="button"
                class="mt-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-amber-900 hover:underline focus-visible:underline focus-visible:outline-hidden"
                :aria-expanded="expanded"
                :aria-controls="contentId"
                @click="expanded = !expanded"
            >
                {{ expanded ? "Show less" : "Show more" }}
                <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4 transition" :class="expanded ? 'rotate-180' : ''" aria-hidden="true">
                    <path
                        fill-rule="evenodd"
                        d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.17l3.71-3.94a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
                        clip-rule="evenodd"
                    />
                </svg>
            </button>
        </div>
    </section>
</template>

<style scoped>
.home-seo-content :deep(h2) {
    margin-top: 1rem;
    font-size: 1rem;
    font-weight: 700;
    color: #020617;
}

.home-seo-content :deep(h3) {
    margin-top: 0.75rem;
    font-weight: 600;
    color: #0f172a;
}

.home-seo-content :deep(p) {
    margin-top: 0.5rem;
}

.home-seo-content :deep(ul),
.home-seo-content :deep(ol) {
    margin-top: 0.5rem;
    padding-left: 1.25rem;
}

.home-seo-content :deep(ul) {
    list-style: disc;
}

.home-seo-content :deep(ol) {
    list-style: decimal;
}

.home-seo-content :deep(a) {
    color: #78350f;
    text-decoration: underline;
}
</style>
