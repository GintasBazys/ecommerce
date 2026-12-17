<script setup lang="ts">
import BaseBadge from "~/components/Shared/BaseBadge.vue"
import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"
import BaseSpinner from "~/components/Shared/BaseSpinner.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { MIN_SEARCH_LENGTH, useProductSearch } from "~/composables/shared/useProductSearch"

const props = defineProps<{
    open: boolean
}>()

const emit = defineEmits<{
    close: []
}>()

const searchTitleId = useId()
const localePath = useLocalePath()
const { query, normalizedQuery, loading, error, results, hasSearched, canSubmit, resultsLocation, search, reset, getProductPath, getProductMeta, getProductImage } =
    useProductSearch()

const searchDialogModel = computed<boolean>({
    get: () => props.open,
    set: (value) => {
        if (!value) {
            closeSearchDialog()
        }
    }
})

watch(query, () => {
    if (props.open) {
        search()
    }
})

// BaseModal focuses the input (data-autofocus) when the dialog opens.
watch(
    () => props.open,
    (opened) => {
        if (!opened) {
            reset()
        }
    }
)

function closeSearchDialog(): void {
    emit("close")
}

async function submitSearch(): Promise<void> {
    if (!canSubmit.value) {
        return
    }

    // Read before closing: closing the dialog resets the query.
    const location = resultsLocation.value
    closeSearchDialog()
    await navigateTo(localePath(location))
}
</script>

<template>
    <BaseModal
        v-model="searchDialogModel"
        :title-id="searchTitleId"
        :close-label="$t('search.close')"
        size="lg"
        overlay-class="z-70 items-start justify-center bg-slate-950/70 p-4 backdrop-blur-sm md:p-6"
        panel-class="mt-14 rounded-4xl border-white/60 bg-linear-to-b from-white to-slate-50"
        content-class="min-h-0"
    >
        <div class="border-b border-slate-200/80 px-4 py-4 md:px-6">
            <div class="mb-4 h-px w-full bg-linear-to-r from-slate-400/0 via-accent-500/45 to-slate-400/0"></div>
            <div class="flex items-center justify-between gap-3">
                <div>
                    <BaseBadge as="p">{{ $t("search.badge") }}</BaseBadge>
                    <h2 :id="searchTitleId" class="mt-3 text-lg font-semibold tracking-tight text-ink-primary">{{ $t("search.products") }}</h2>
                </div>
            </div>
        </div>

        <div class="border-b border-slate-200/80 px-4 py-4 md:px-6">
            <form class="grid gap-3 sm:grid-cols-[1fr_auto]" @submit.prevent="submitSearch">
                <label>
                    <span class="sr-only">{{ $t("search.byName") }}</span>
                    <input
                        v-model="query"
                        data-autofocus
                        name="q"
                        type="search"
                        autocomplete="off"
                        class="ui-field shadow-card min-h-11 rounded-2xl bg-linear-to-b from-white to-surface-soft"
                        :placeholder="$t('search.byNamePlaceholder')"
                    />
                </label>
                <BaseButton
                    type="submit"
                    variant="accent"
                    class="min-h-12 px-5"
                    :disabled="!canSubmit"
                >
                    {{ $t("search.viewResults") }}
                </BaseButton>
            </form>
            <p class="mt-2 text-sm text-ink-muted" aria-live="polite">
                <span v-if="normalizedQuery.length < MIN_SEARCH_LENGTH">{{ $t("search.minLength", { min: MIN_SEARCH_LENGTH }) }}</span>
                <span v-else-if="loading">{{ $t("search.searching") }}</span>
                <span v-else-if="error">{{ error }}</span>
                <span v-else-if="hasSearched">
                    {{ $t("search.resultCount", results.length) }}
                </span>
            </p>
        </div>

        <div class="px-4 py-3 md:px-6 md:py-4">
            <!-- Visual only: the status line above announces "Searching…". -->
            <div v-if="loading" class="flex items-center justify-center py-12">
                <BaseSpinner size="lg" class="text-accent-700" />
            </div>

            <div
                v-else-if="hasSearched && !results.length"
                class="shadow-card rounded-3xl border border-white/80 bg-white/80 px-4 py-8 text-center text-sm text-ink-muted"
            >
                {{ $t("search.noProducts") }}
            </div>

            <ul v-if="results.length" class="grid gap-2">
                <li v-for="product in results" :key="product.id">
                    <NuxtLinkLocale
                        class="shadow-card flex items-center gap-3 rounded-2xl border border-transparent bg-white/72 px-3 py-3 transition hover:border-accent-200 hover:bg-white"
                        :to="getProductPath(product.handle)"
                        @click="closeSearchDialog"
                    >
                        <NuxtImage
                            :src="getProductImage(product)"
                            :alt="product.title || $t('product.imageFallback')"
                            width="80"
                            height="80"
                            class="h-20 w-20 rounded-xl bg-slate-100 object-cover"
                        />
                        <div class="min-w-0 flex-1">
                            <p class="truncate text-sm font-semibold text-ink-primary">{{ product.title }}</p>
                            <p class="truncate text-xs font-medium tracking-wide text-ink-muted">{{ getProductMeta(product) }}</p>
                        </div>
                        <span class="text-xs font-semibold tracking-widest text-accent-900">{{ $t("search.open") }}</span>
                    </NuxtLinkLocale>
                </li>
            </ul>
        </div>
    </BaseModal>
</template>
