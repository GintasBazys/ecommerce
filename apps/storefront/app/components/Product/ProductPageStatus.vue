<script setup lang="ts">
import BaseButton from "~/components/Shared/BaseButton.vue"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"

// Placeholder while the product loads (laid out like the page, so nothing jumps) and the load error.
defineProps<{
    status: "loading" | "error"
}>()

const emit = defineEmits<{
    retry: []
}>()
</script>

<template>
    <div v-if="status === 'loading'" class="bg-surface-soft pb-16" aria-busy="true">
        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <div class="mb-5 h-4 w-48 animate-pulse rounded bg-slate-200"></div>
            <div class="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
                <div class="aspect-square animate-pulse rounded-2xl bg-slate-200"></div>
                <div class="grid content-start gap-4">
                    <div class="h-4 w-24 animate-pulse rounded bg-slate-200"></div>
                    <div class="h-8 w-3/4 animate-pulse rounded bg-slate-200"></div>
                    <div class="h-9 w-32 animate-pulse rounded bg-slate-200"></div>
                    <div class="h-16 animate-pulse rounded bg-slate-200"></div>
                    <div class="h-12 animate-pulse rounded-lg bg-slate-200"></div>
                </div>
            </div>
            <span class="sr-only" role="status">{{ $t("product.loading") }}</span>
        </div>
    </div>

    <div v-else class="bg-surface-soft px-4 py-16 sm:px-6">
        <div class="mx-auto grid max-w-xl justify-items-center gap-3 text-center" role="alert">
            <h1 class="text-2xl font-bold tracking-tight text-ink-primary">{{ $t("product.loadErrorTitle") }}</h1>
            <p class="text-sm leading-6 text-ink-muted">{{ $t("product.loadErrorText") }}</p>
            <div class="mt-2 flex flex-wrap justify-center gap-3">
                <BaseButton type="button" variant="accent" class="px-5" @click="emit('retry')">{{ $t("common.tryAgain") }}</BaseButton>
                <NuxtLinkLocale :to="ALL_PRODUCTS_URL_HANDLE" class="ui-btn-secondary px-5">{{ $t("search.browse") }}</NuxtLinkLocale>
            </div>
        </div>
    </div>
</template>
