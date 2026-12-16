<script setup lang="ts">
import type { Review } from "@/types/interfaces"

import { formatDate } from "@/utils/formatDate"
import BaseButton from "~/components/Shared/BaseButton.vue"
import StarRating from "~/components/Shared/StarRating.vue"

const { t } = useI18n()

// Rating summary (average, count, and the star breakdown when every review is loaded) beside the reviews.
const { reviews, averageRating, reviewCount, canWrite, loading = false } = defineProps<{
    reviews: Review[]
    averageRating: number | null
    reviewCount: number
    canWrite: boolean
    // Reviews are still loading: placeholders instead of a rating or "No reviews yet" that would then change.
    loading?: boolean
}>()

const emit = defineEmits<{
    "open-review": []
}>()

type ReviewItem = { id: string; rating: number; title: string; author: string; content: string; date: string }

const items = computed<ReviewItem[]>(() =>
    reviews.map((review, index) => ({
        id: review.id || `review-${index}`,
        rating: Math.min(Math.max(Number(review.rating) || 0, 0), 5),
        title: review.title?.trim() || "",
        author: `${review.first_name?.trim() || ""} ${review.last_name?.trim()?.charAt(0) || ""}`.trim() || t("reviews.verifiedCustomer"),
        content: review.content?.trim() || "",
        date: review.created_at ? formatDate(review.created_at) : ""
    }))
)

// Only drawn when every review is loaded, so the bars never describe a subset.
const breakdown = computed<{ stars: number; count: number; percent: number }[]>(() => {
    if (!items.value.length || items.value.length !== reviewCount) {
        return []
    }

    return [5, 4, 3, 2, 1].map((stars) => {
        const count = items.value.filter((item) => Math.round(item.rating) === stars).length
        return { stars, count, percent: Math.round((count / items.value.length) * 100) }
    })
})

const countLabel = computed<string>(() => t("reviews.count", reviewCount))
</script>

<template>
    <section id="reviews" class="scroll-mt-44 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8" aria-labelledby="product-reviews-heading">
        <h2 id="product-reviews-heading" class="text-xl font-bold tracking-tight text-ink-primary sm:text-2xl">{{ $t("reviews.title") }}</h2>

        <div class="mt-5 grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12">
            <div class="grid content-start gap-4">
                <div v-if="loading" class="h-10 w-40 animate-pulse rounded bg-slate-200" aria-hidden="true"></div>
                <div v-else-if="averageRating" class="flex items-center gap-3">
                    <span class="text-4xl leading-none font-bold text-ink-primary">{{ averageRating.toFixed(1) }}</span>
                    <span class="grid gap-1">
                        <StarRating :rating="averageRating" size="md" />
                        <span class="text-sm text-ink-muted">{{ countLabel }}</span>
                    </span>
                </div>

                <ul v-if="breakdown.length" class="grid gap-1.5 text-sm" :aria-label="$t('reviews.breakdown')">
                    <li v-for="row in breakdown" :key="row.stars" class="grid grid-cols-[3.5rem_minmax(0,1fr)_2rem] items-center gap-2">
                        <span class="text-ink-muted">{{ $t("reviews.stars", row.stars) }}</span>
                        <span class="h-2 overflow-hidden rounded-full bg-slate-100">
                            <span class="block h-full rounded-full bg-accent-500" :style="{ width: `${row.percent}%` }"></span>
                        </span>
                        <span class="text-right text-ink-subtle">{{ row.count }}</span>
                    </li>
                </ul>

                <BaseButton v-if="canWrite" variant="secondary" class="w-full" @click="emit('open-review')">{{ $t("reviews.write") }}</BaseButton>
                <p v-else class="text-sm text-ink-muted">
                    <i18n-t keypath="reviews.signInToWrite" scope="global">
                        <template #link>
                            <NuxtLinkLocale to="/signin" class="font-semibold text-ink-primary underline underline-offset-2">{{ $t("reviews.signInLink") }}</NuxtLinkLocale>
                        </template>
                    </i18n-t>
                </p>
            </div>

            <div v-if="loading" class="grid content-start gap-3" aria-busy="true">
                <div v-for="n in 2" :key="n" class="h-20 animate-pulse rounded-xl bg-slate-100"></div>
                <span class="sr-only" role="status">{{ $t("reviews.loading") }}</span>
            </div>
            <ul v-else-if="items.length" class="divide-y divide-slate-200 border-t border-slate-200 lg:border-t-0">
                <li v-for="item in items" :key="item.id" class="py-5 first:pt-5 lg:first:pt-0">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <StarRating :rating="item.rating" />
                        <span v-if="item.date" class="text-sm text-ink-subtle">{{ item.date }}</span>
                    </div>
                    <h3 v-if="item.title" class="mt-2 text-base font-semibold text-ink-primary">{{ item.title }}</h3>
                    <p v-if="item.content" class="mt-1 text-sm leading-6 whitespace-pre-line text-ink-secondary">{{ item.content }}</p>
                    <p class="mt-2 text-sm text-ink-subtle">{{ item.author }}</p>
                </li>
            </ul>
            <p v-else class="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-ink-muted">
                {{ $t("reviews.empty") }}
            </p>
        </div>
    </section>
</template>
