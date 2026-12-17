<script setup lang="ts">
import type { BlogTocItem } from "~~/shared/blog"

// The article's section links: a collapsible box above the text on small screens, a sticky rail list on desktop.
const { items, variant } = defineProps<{
    items: BlogTocItem[]
    variant: "inline" | "rail"
}>()

const headingId = useId()
</script>

<template>
    <details v-if="variant === 'inline'" class="mb-8 rounded-2xl border border-slate-200 bg-white p-4 lg:hidden">
        <summary class="cursor-pointer text-sm font-semibold text-ink-primary">{{ $t("blog.inThisArticle") }}</summary>
        <ol class="mt-3 grid gap-2 text-sm">
            <li v-for="item in items" :key="item.id">
                <a :href="`#${item.id}`" class="text-ink-muted hover:text-accent-900">{{ item.text }}</a>
            </li>
        </ol>
    </details>

    <nav v-else :aria-labelledby="headingId">
        <h2 :id="headingId" class="text-label-sm tracking-label-tight mb-3 font-bold text-ink-subtle uppercase">{{ $t("blog.inThisArticle") }}</h2>
        <ol class="grid gap-2 border-l border-slate-200 text-sm">
            <li v-for="item in items" :key="item.id">
                <a :href="`#${item.id}`" class="-ml-px block border-l-2 border-transparent py-0.5 pl-4 text-ink-muted hover:border-accent-500 hover:text-ink-primary">
                    {{ item.text }}
                </a>
            </li>
        </ol>
    </nav>
</template>
