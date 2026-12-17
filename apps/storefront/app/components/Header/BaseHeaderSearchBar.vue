<script setup lang="ts">
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { MIN_SEARCH_LENGTH, useProductSearch } from "~/composables/shared/useProductSearch"

const rootRef = useTemplateRef<HTMLElement>("rootRef")
const listboxId = useId()
const inputId = useId()
const open = ref<boolean>(false)
const activeIndex = ref<number>(-1)
const route = useRoute()
const localePath = useLocalePath()

const { query, normalizedQuery, loading, error, results, hasSearched, canSubmit, resultsLocation, search, reset, getProductPath, getProductMeta, getProductImage } =
    useProductSearch()

const panelVisible = computed<boolean>(() => open.value && normalizedQuery.value.length >= MIN_SEARCH_LENGTH)
const activeOptionId = computed<string | undefined>(() => (activeIndex.value >= 0 ? `${listboxId}-option-${activeIndex.value}` : undefined))

watch(query, () => {
    activeIndex.value = -1
    open.value = true
    search()
})

watch(
    () => route.fullPath,
    () => {
        open.value = false
        reset()
    }
)

function close(): void {
    open.value = false
    activeIndex.value = -1
}

function onKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
        close()
        return
    }

    if (!panelVisible.value || !results.value.length) {
        return
    }

    if (event.key === "ArrowDown") {
        event.preventDefault()
        activeIndex.value = (activeIndex.value + 1) % results.value.length
    } else if (event.key === "ArrowUp") {
        event.preventDefault()
        activeIndex.value = activeIndex.value <= 0 ? results.value.length - 1 : activeIndex.value - 1
    }
}

async function onSubmit(): Promise<void> {
    const activeProduct = activeIndex.value >= 0 ? results.value[activeIndex.value] : undefined

    if (activeProduct) {
        close()
        await navigateTo(localePath(getProductPath(activeProduct.handle)))
        return
    }

    if (!canSubmit.value) {
        return
    }

    close()
    await navigateTo(localePath(resultsLocation.value))
}

function onFocusOut(event: FocusEvent): void {
    if (!(event.relatedTarget instanceof Node) || !rootRef.value?.contains(event.relatedTarget)) {
        close()
    }
}
</script>

<template>
    <div ref="rootRef" class="relative w-full" @focusout="onFocusOut">
        <form role="search" class="relative flex w-full items-center" @submit.prevent="onSubmit">
            <label :for="inputId" class="sr-only">{{ $t("search.products") }}</label>
            <input
                :id="inputId"
                v-model="query"
                type="search"
                name="q"
                autocomplete="off"
                role="combobox"
                aria-autocomplete="list"
                :aria-expanded="panelVisible"
                :aria-controls="listboxId"
                :aria-activedescendant="activeOptionId"
                :placeholder="$t('search.barPlaceholder')"
                class="h-11 w-full rounded-full border-2 border-slate-200 bg-white pr-14 pl-5 text-base text-ink-primary shadow-sm transition placeholder:text-ink-subtle hover:border-slate-300 focus:border-accent-500 focus:outline-hidden"
                @focus="open = true"
                @keydown="onKeydown"
            />
            <button
                type="submit"
                class="bg-accent-cta absolute right-1 inline-flex h-9 w-12 items-center justify-center rounded-full text-ink-primary transition hover:bg-accent-cta-hover focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
            >
                <span class="sr-only">{{ $t("search.showResults") }}</span>
                <svg viewBox="0 0 24 24" fill="none" class="h-5 w-5" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <path d="m20 20-3.5-3.5" stroke-linecap="round" />
                </svg>
            </button>
        </form>

        <div
            v-show="panelVisible"
            class="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-elevated"
        >
            <p class="border-b border-slate-100 px-4 py-2 text-sm text-ink-muted" aria-live="polite">
                <span v-if="loading">{{ $t("search.searching") }}</span>
                <span v-else-if="error">{{ error }}</span>
                <span v-else-if="hasSearched && !results.length">{{ $t("search.noProducts") }}</span>
                <span v-else-if="hasSearched">{{ $t("search.suggestionCount", results.length) }}</span>
            </p>
            <ul :id="listboxId" role="listbox" :aria-label="$t('search.suggestions')" class="max-h-96 overflow-y-auto py-1">
                <li
                    v-for="(product, index) in results"
                    :id="`${listboxId}-option-${index}`"
                    :key="product.id"
                    role="option"
                    :aria-selected="index === activeIndex"
                >
                    <NuxtLinkLocale
                        :to="getProductPath(product.handle)"
                        tabindex="-1"
                        class="flex items-center gap-3 px-4 py-2 transition hover:bg-slate-50"
                        :class="index === activeIndex ? 'bg-accent-50' : ''"
                        @click="close"
                    >
                        <NuxtImage
                            :src="getProductImage(product)"
                            :alt="product.title || $t('product.imageFallback')"
                            width="56"
                            height="56"
                            class="h-14 w-14 shrink-0 rounded-xl bg-slate-100 object-cover"
                        />
                        <span class="min-w-0">
                            <span class="block truncate text-sm font-semibold text-ink-primary">{{ product.title }}</span>
                            <span class="block truncate text-xs text-ink-muted">{{ getProductMeta(product) }}</span>
                        </span>
                    </NuxtLinkLocale>
                </li>
            </ul>
            <NuxtLinkLocale
                v-if="canSubmit && results.length"
                :to="resultsLocation"
                class="block border-t border-slate-100 px-4 py-3 text-sm font-semibold text-accent-900 hover:bg-slate-50"
                @click="close"
            >
                {{ $t("search.seeAll", { query: normalizedQuery }) }}
            </NuxtLinkLocale>
        </div>
    </div>
</template>
