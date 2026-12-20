<script setup lang="ts">
import type { NavigationCategory } from "~/types/navigation"

import BaseButton from "~/components/Shared/BaseButton.vue"
import CategoryImage from "~/components/Shared/CategoryImage.vue"
import { getChildCategories, getTopLevelCategories } from "~/utils/categories"
import { allProductsPath, categoryPagePath } from "~/utils/consts"

const props = defineProps<{
    open: boolean
    categories: NavigationCategory[]
}>()

const emit = defineEmits<{
    "update:open": [value: boolean]
}>()

const catalogMenuRef = useTemplateRef<HTMLElement>("catalogMenuRef")
const toggleRef = useTemplateRef<InstanceType<typeof BaseButton>>("toggleRef")
const activeCategoryId = ref<string | null>(null)

const topLevelCategories = computed<NavigationCategory[]>(() => getTopLevelCategories(props.categories))

const activeCategory = computed<NavigationCategory | null>(
    () => topLevelCategories.value.find((category) => category.id === activeCategoryId.value) ?? topLevelCategories.value[0] ?? null
)

const activeChildren = computed<NavigationCategory[]>(() => (activeCategory.value ? getChildCategories(props.categories, activeCategory.value.id) : []))

function toggleCatalogMenu(): void {
    emit("update:open", !props.open)
}

function closeCatalogMenu(): void {
    emit("update:open", false)
}

function onDocumentPointerDown(event: PointerEvent): void {
    if (!props.open || !catalogMenuRef.value || !(event.target instanceof Node)) {
        return
    }

    if (!catalogMenuRef.value.contains(event.target)) {
        closeCatalogMenu()
    }
}

function onCatalogKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape" && props.open) {
        closeCatalogMenu()
        // The panel and any link focused in it are removed, so give focus back to the toggle.
        toggleRef.value?.focus()
    }
}

// Tabbing out of the menu closes it, so the open panel never covers what the keyboard user moved to.
function onCatalogFocusOut(event: FocusEvent): void {
    if (props.open && event.relatedTarget instanceof Node && !catalogMenuRef.value?.contains(event.relatedTarget)) {
        closeCatalogMenu()
    }
}

watch(
    () => props.open,
    (opened) => {
        if (!opened) {
            activeCategoryId.value = null
        }
    }
)

onMounted(() => {
    document.addEventListener("pointerdown", onDocumentPointerDown)
})

onBeforeUnmount(() => {
    document.removeEventListener("pointerdown", onDocumentPointerDown)
})
</script>

<template>
    <div ref="catalogMenuRef" class="static" @keydown="onCatalogKeydown" @focusout="onCatalogFocusOut">
        <BaseButton
            ref="toggleRef"
            type="button"
            class="inline-flex h-9 items-center gap-2 rounded-full bg-slate-900 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
            :aria-expanded="open"
            aria-controls="catalog-menu"
            @click="toggleCatalogMenu"
        >
            <svg viewBox="0 0 24 24" fill="none" class="h-4 w-4" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" stroke-linecap="round" />
            </svg>
            {{ $t("header.allCategories") }}
        </BaseButton>

        <div
            v-if="open"
            id="catalog-menu"
            class="absolute inset-x-0 top-full z-50 border-t border-slate-200 bg-white shadow-elevated"
        >
            <div class="mx-auto grid max-h-[70vh] w-full max-w-7xl grid-cols-[16rem_1fr] px-4">
                <div class="overflow-y-auto border-r border-slate-100 py-4 pr-2">
                    <h2 class="px-3 pb-2 text-xs font-bold tracking-widest text-ink-subtle uppercase">{{ $t("header.shopByCategory") }}</h2>
                    <ul :aria-label="$t('header.productCategories')">
                        <li v-for="category in topLevelCategories" :key="category.id">
                            <NuxtLinkLocale
                                :to="categoryPagePath(category.handle)"
                                class="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-semibold transition"
                                :class="category.id === activeCategory?.id ? 'bg-accent-50 text-accent-900' : 'text-ink-secondary hover:bg-slate-50'"
                                @mouseenter="activeCategoryId = category.id"
                                @focus="activeCategoryId = category.id"
                                @click="closeCatalogMenu"
                            >
                                {{ category.name }}
                                <svg viewBox="0 0 20 20" fill="currentColor" class="h-4 w-4 opacity-60" aria-hidden="true">
                                    <path
                                        fill-rule="evenodd"
                                        d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.17 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Z"
                                        clip-rule="evenodd"
                                    />
                                </svg>
                            </NuxtLinkLocale>
                        </li>
                    </ul>
                    <NuxtLinkLocale
                        :to="allProductsPath()"
                        class="mt-2 block rounded-xl px-3 py-2 text-sm font-semibold text-accent-900 hover:bg-slate-50"
                        @click="closeCatalogMenu"
                    >
                        {{ $t("header.viewAllProducts") }}
                    </NuxtLinkLocale>
                </div>

                <div v-if="activeCategory" class="overflow-y-auto py-4 pl-6">
                    <div class="mb-3 flex items-center justify-between gap-4">
                        <p class="text-lg font-semibold text-ink-primary">{{ activeCategory.name }}</p>
                        <NuxtLinkLocale
                            v-if="activeChildren.length"
                            :to="categoryPagePath(activeCategory.handle)"
                            class="text-sm font-semibold text-accent-900 hover:underline"
                            @click="closeCatalogMenu"
                        >
                            {{ $t("header.viewAllIn", { name: activeCategory.name }) }}
                        </NuxtLinkLocale>
                    </div>
                    <ul v-if="activeChildren.length" class="grid grid-cols-3 gap-3 xl:grid-cols-4" :aria-label="activeCategory.name">
                        <li v-for="category in activeChildren" :key="category.id">
                            <NuxtLinkLocale
                                :to="categoryPagePath(category.handle)"
                                class="group flex items-center gap-3 rounded-2xl border border-slate-100 p-2 transition hover:border-accent-200 hover:bg-accent-50/40 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                                @click="closeCatalogMenu"
                            >
                                <span class="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-slate-100 text-lg">
                                    <CategoryImage :name="category.name" :image-url="category.imageUrl" :size="112" />
                                </span>
                                <span class="min-w-0 truncate text-sm font-semibold text-ink-primary group-hover:text-accent-900">{{ category.name }}</span>
                            </NuxtLinkLocale>
                        </li>
                    </ul>
                    <!-- A category without subcategories gets one card that leads to all of its products. -->
                    <NuxtLinkLocale
                        v-else
                        :to="categoryPagePath(activeCategory.handle)"
                        class="group flex max-w-md items-center gap-4 rounded-2xl border border-slate-100 p-3 transition hover:border-accent-200 hover:bg-accent-50/40 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                        @click="closeCatalogMenu"
                    >
                        <span class="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100 text-3xl">
                            <CategoryImage :name="activeCategory.name" :image-url="activeCategory.imageUrl" :size="192" />
                        </span>
                        <span class="text-sm font-semibold text-accent-900 group-hover:underline">{{ $t("header.viewAllIn", { name: activeCategory.name }) }}</span>
                    </NuxtLinkLocale>
                </div>
            </div>
        </div>
    </div>
</template>
