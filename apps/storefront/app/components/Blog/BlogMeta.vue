<script setup lang="ts">
import { formatDate } from "~/utils/formatDate"

const { t } = useI18n()

const {
    publishedAt,
    readingMinutes = 0,
    author = null,
    tone = "default"
} = defineProps<{
    publishedAt: string | null
    readingMinutes?: number
    author?: string | null
    tone?: "default" | "inverse"
}>()

const dateLabel = computed<string>(() => formatDate(publishedAt))
const parts = computed<string[]>(() => [author ? t("blog.by", { author }) : "", readingMinutes > 0 ? t("blog.readingTime", { minutes: readingMinutes }) : ""].filter(Boolean))
</script>

<template>
    <p
        class="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs leading-5"
        :class="tone === 'inverse' ? 'text-white/80' : 'text-ink-subtle'"
    >
        <time v-if="dateLabel && publishedAt" :datetime="publishedAt">{{ dateLabel }}</time>
        <template v-for="part in parts" :key="part">
            <span aria-hidden="true" class="h-1 w-1 rounded-full" :class="tone === 'inverse' ? 'bg-white/50' : 'bg-slate-300'"></span>
            <span>{{ part }}</span>
        </template>
    </p>
</template>
