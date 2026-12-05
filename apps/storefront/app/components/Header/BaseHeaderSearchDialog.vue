<script setup lang="ts">
import BaseButton from "~/components/Shared/BaseButton.vue"
import BaseModal from "~/components/Shared/BaseModal.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { MIN_SEARCH_LENGTH, useProductSearch } from "~/composables/shared/useProductSearch"

const props = defineProps<{
    open: boolean
    regionId: string
    selectedCountryCode: string
    regionReady: boolean
}>()

const emit = defineEmits<{
    close: []
}>()

const searchInputRef = useTemplateRef<HTMLInputElement>("searchInputRef")
const searchTitleId = useId()
const {
    query: searchQuery,
    normalizedQuery: normalizedSearchQuery,
    loading: searchLoading,
    error: searchError,
    results: searchResults,
    hasSearched: searchHasSearched,
    canSubmit,
    search,
    reset,
    getResultsPath,
    getProductPath,
    getProductMeta,
    getProductImage
} = useProductSearch({
    regionId: toRef(props, "regionId"),
    selectedCountryCode: toRef(props, "selectedCountryCode"),
    regionReady: toRef(props, "regionReady")
})

const searchDialogModel = computed<boolean>({
    get: () => props.open,
    set: (value) => {
        if (!value) {
            closeSearchDialog()
        }
    }
})

watch(searchQuery, () => {
    if (props.open) {
        search()
    }
})

watch(
    () => props.open,
    async (opened) => {
        if (!opened) {
            reset()
            return
        }

        await nextTick()
        searchInputRef.value?.focus()
    },
    { immediate: true }
)

function closeSearchDialog(): void {
    emit("close")
}

async function submitSearch(): Promise<void> {
    if (!canSubmit.value) {
        return
    }

    const query = normalizedSearchQuery.value
    closeSearchDialog()
    await navigateTo({ path: getResultsPath(), query: { q: query } })
}
</script>

<template>
    <BaseModal
        v-model="searchDialogModel"
        :title-id="searchTitleId"
        close-label="Close search"
        size="lg"
        overlay-class="z-70 items-start justify-center bg-slate-950/70 p-4 backdrop-blur-sm md:p-6"
        panel-class="mt-14 rounded-4xl border-white/60 bg-linear-to-b from-white to-slate-50"
        content-class="min-h-0"
    >
        <div class="border-b border-slate-200/80 px-4 py-4 md:px-6">
            <div class="mb-4 h-px w-full bg-linear-to-r from-slate-400/0 via-amber-500/45 to-slate-400/0"></div>
            <div class="flex items-center justify-between gap-3">
                <div>
                    <p
                        class="text-label-2xs tracking-label inline-flex rounded-full border border-amber-200/70 bg-amber-50 px-3 py-1 font-semibold text-amber-900 uppercase"
                    >
                        Search
                    </p>
                    <h2 :id="searchTitleId" class="mt-3 text-lg font-semibold tracking-tight text-slate-950">Search products</h2>
                </div>
            </div>
        </div>

        <div class="border-b border-slate-200/80 px-4 py-4 md:px-6">
            <form class="grid gap-3 sm:grid-cols-[1fr_auto]" @submit.prevent="submitSearch">
                <label>
                    <span class="sr-only">Search by product name</span>
                    <input
                        ref="searchInputRef"
                        v-model="searchQuery"
                        data-autofocus
                        name="q"
                        type="search"
                        autocomplete="off"
                        class="ui-input shadow-card rounded-2xl border-slate-300 bg-linear-to-b from-white to-slate-50 text-slate-900"
                        placeholder="Search by product name…"
                    />
                </label>
                <BaseButton
                    type="submit"
                    variant="accent"
                    class="min-h-12 px-5"
                    :disabled="!canSubmit"
                >
                    View results
                </BaseButton>
            </form>
            <p class="mt-2 text-sm text-slate-600" aria-live="polite">
                <span v-if="normalizedSearchQuery.length < MIN_SEARCH_LENGTH">Type at least {{ MIN_SEARCH_LENGTH }} characters</span>
                <span v-else-if="searchLoading">Searching…</span>
                <span v-else-if="searchError">{{ searchError }}</span>
                <span v-else-if="searchHasSearched">
                    {{ searchResults.length }} result{{ searchResults.length === 1 ? "" : "s" }}
                </span>
            </p>
        </div>

        <div class="px-4 py-3 md:px-6 md:py-4">
            <div v-if="searchLoading" class="flex items-center justify-center py-12" role="status" aria-live="polite">
                <span class="h-7 w-7 animate-spin rounded-full border-2 border-slate-300 border-t-amber-700"></span>
            </div>

            <div
                v-else-if="searchHasSearched && !searchResults.length"
                class="shadow-card rounded-3xl border border-white/80 bg-white/80 px-4 py-8 text-center text-sm text-slate-600"
            >
                No products found.
            </div>

            <ul v-if="searchResults.length" class="grid gap-2">
                <li v-for="product in searchResults" :key="product.id">
                    <NuxtLink
                        class="shadow-card flex items-center gap-3 rounded-2xl border border-transparent bg-white/72 px-3 py-3 transition hover:border-amber-200 hover:bg-white"
                        :to="getProductPath(product.handle)"
                        @click="closeSearchDialog"
                    >
                        <NuxtImage
                            :src="getProductImage(product)"
                            :alt="product.title || 'Product image'"
                            width="80"
                            height="80"
                            class="h-20 w-20 rounded-xl bg-slate-100 object-cover"
                        />
                        <div class="min-w-0 flex-1">
                            <p class="truncate text-sm font-semibold text-slate-950">{{ product.title }}</p>
                            <p class="truncate text-xs font-medium tracking-wide text-slate-600">{{ getProductMeta(product) }}</p>
                        </div>
                        <span class="text-xs font-semibold tracking-widest text-amber-900">Open</span>
                    </NuxtLink>
                </li>
            </ul>
        </div>
    </BaseModal>
</template>
