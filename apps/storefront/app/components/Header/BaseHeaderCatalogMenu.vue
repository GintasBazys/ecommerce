<script setup lang="ts">
// The desktop categories menu: top-level categories on the left, the subcategories of the active one on the right. Every
// pane is rendered on open and stacked in the same place, so the panel keeps the size of the largest one and switching
// only changes which pane is visible. Each pane follows its category in the document, so Tab reaches every subcategory.
import { useTimeoutFn } from "@vueuse/core"

import type { NavigationCategory } from "~/types/navigation"

import BaseButton from "~/components/Shared/BaseButton.vue"
import CategoryImage from "~/components/Shared/CategoryImage.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { getCategoryGroups } from "~/utils/categories"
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

// The rest are on the category's own page, which every pane links to.
const MAX_CHILDREN = 12
// Long enough to cross a category without opening it, short enough to feel immediate when stopping on one.
const HOVER_DELAY_MS = 100

const groups = computed(() =>
    getCategoryGroups(props.categories).map(({ category, children }) => ({ category, children: children.slice(0, MAX_CHILDREN) }))
)

// The panel is as wide as its fullest category needs, and the same for all of them.
const layout = computed(() => {
    const mostChildren = Math.max(0, ...groups.value.map(({ children }) => children.length))

    if (mostChildren > 6) {
        return { panel: "w-5xl", children: "grid-cols-3" }
    }

    return mostChildren > 3 ? { panel: "w-4xl", children: "grid-cols-2" } : { panel: "w-2xl", children: "grid-cols-1" }
})

const route = useRoute()
const localePath = useLocalePath()
const selectedId = shallowRef<string | null>(null)

// Until the shopper picks one, the category of the current page is active, or else the first.
const activeId = computed(() => {
    const isCurrent = ({ handle }: NavigationCategory) => localePath(categoryPagePath(handle)) === route.path
    const active =
        groups.value.find(({ category }) => category.id === selectedId.value) ??
        groups.value.find(({ category, children }) => isCurrent(category) || children.some(isCurrent)) ??
        groups.value[0]

    return active?.category.id
})

let hoveredId: string | null = null
const hoverTimer = useTimeoutFn(() => (selectedId.value = hoveredId), HOVER_DELAY_MS, { immediate: false })

function onCategoryPointerMove(event: PointerEvent, id: string): void {
    if (event.pointerType === "touch") {
        return
    }

    // Moving right means going to the open pane, often across other categories, so wait until that movement ends.
    const headingToPane = event.movementX > Math.abs(event.movementY) / 2

    if (hoveredId !== id || headingToPane || !hoverTimer.isPending.value) {
        hoveredId = id
        hoverTimer.start()
    }
}

// A click also focuses the link, but only keyboard focus should switch the pane.
function onCategoryFocus(event: FocusEvent, id: string): void {
    if (event.target instanceof Element && event.target.matches(":focus-visible")) {
        hoverTimer.stop()
        selectedId.value = id
    }
}

// Touch has no hover, so the first tap on a category shows its pane and the next one opens its page.
let pressedByTouch = false

function onCategoryClick(event: MouseEvent, id: string): void {
    const showPane = pressedByTouch && activeId.value !== id
    pressedByTouch = false

    if (showPane) {
        event.preventDefault()
        selectedId.value = id
    } else {
        closeCatalogMenu()
    }
}

watch(
    () => props.open,
    () => {
        hoverTimer.stop()
        selectedId.value = null
    }
)

const focusClass = "focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"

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

onMounted(() => {
    document.addEventListener("pointerdown", onDocumentPointerDown)
})

onBeforeUnmount(() => {
    document.removeEventListener("pointerdown", onDocumentPointerDown)
})
</script>

<template>
    <div ref="catalogMenuRef" class="relative" @keydown="onCatalogKeydown" @focusout="onCatalogFocusOut">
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

        <!-- Pointer-only backdrop: keyboard users close the menu with Escape or by leaving it. -->
        <div v-if="open" class="fixed inset-x-0 top-(--site-header-offset) bottom-0 z-40 bg-slate-950/55" @click="closeCatalogMenu"></div>

        <nav
            v-if="open"
            id="catalog-menu"
            class="absolute top-full left-0 z-50 mt-4 max-h-[calc(100dvh-var(--site-header-offset)-2rem)] max-w-[calc(100vw-3rem)] overflow-y-auto overscroll-contain rounded-2xl bg-white shadow-elevated"
            :class="layout.panel"
            :aria-label="$t('header.productCategories')"
        >
            <!-- One row per category and one for the last link; the spare height goes below them. -->
            <ul
                class="grid grid-cols-[14rem_minmax(0,1fr)] pt-4"
                :style="{ gridTemplateRows: `repeat(${groups.length + 1}, auto) minmax(1rem, 1fr)` }"
            >
                <li v-for="({ category, children }, index) in groups" :key="category.id" class="contents">
                    <NuxtLinkLocale
                        :to="categoryPagePath(category.handle)"
                        class="col-start-1 mx-3 flex min-h-11 items-center justify-between gap-2 rounded-xl px-3 py-2 text-base font-bold"
                        :class="[focusClass, activeId === category.id ? 'bg-accent-50 text-accent-900' : 'text-ink-primary']"
                        :style="{ gridRow: index + 1 }"
                        @pointerenter="onCategoryPointerMove($event, category.id)"
                        @pointermove="onCategoryPointerMove($event, category.id)"
                        @pointerleave="hoverTimer.stop()"
                        @pointerdown="pressedByTouch = $event.pointerType === 'touch'"
                        @focus="onCategoryFocus($event, category.id)"
                        @click.capture="onCategoryClick($event, category.id)"
                    >
                        {{ category.name }}
                        <svg
                            v-if="children.length"
                            viewBox="0 0 20 20"
                            fill="none"
                            class="h-4 w-4 shrink-0"
                            stroke="currentColor"
                            stroke-width="1.8"
                            aria-hidden="true"
                        >
                            <path d="M7.5 5 12.5 10 7.5 15" stroke-linecap="round" stroke-linejoin="round" />
                        </svg>
                    </NuxtLinkLocale>

                    <div
                        class="col-start-2 -mt-4 border-l border-slate-200"
                        :class="{ invisible: activeId !== category.id }"
                        :style="{ gridRow: '1 / -1' }"
                    >
                        <!-- Stays in view when a long list of categories scrolls. -->
                        <div class="sticky top-0 flex h-full max-h-80 gap-5 p-5">
                            <ul v-if="children.length" class="grid min-w-0 flex-1 content-start gap-x-3 gap-y-1" :class="layout.children" :aria-label="category.name">
                                <li v-for="child in children" :key="child.id">
                                    <NuxtLinkLocale
                                        :to="categoryPagePath(child.handle)"
                                        class="flex min-h-15 items-center gap-3 rounded-xl p-1.5 text-sm font-semibold text-ink-primary hover:bg-slate-50 hover:text-accent-900 aria-[current=page]:bg-accent-50 aria-[current=page]:text-accent-900"
                                        :class="focusClass"
                                        @click="closeCatalogMenu"
                                    >
                                        <span class="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-slate-100 text-base">
                                            <CategoryImage :name="child.name" :image-url="child.imageUrl" :size="96" />
                                        </span>
                                        <span class="line-clamp-2 min-w-0 break-words">{{ child.name }}</span>
                                    </NuxtLinkLocale>
                                </li>
                            </ul>

                            <NuxtLinkLocale
                                :to="categoryPagePath(category.handle)"
                                class="relative isolate flex min-h-44 flex-col justify-end overflow-hidden rounded-2xl bg-slate-900 p-4 text-white focus-visible:ring-offset-2"
                                :class="[focusClass, children.length ? 'w-52 shrink-0' : 'flex-1']"
                                @click="closeCatalogMenu"
                            >
                                <template v-if="category.imageUrl">
                                    <NuxtImage
                                        :src="category.imageUrl"
                                        alt=""
                                        :width="448"
                                        :height="352"
                                        class="absolute inset-0 -z-20 h-full w-full object-cover"
                                    />
                                    <span class="absolute inset-0 -z-10 bg-linear-to-t from-slate-950/85 via-slate-950/55 to-slate-950/25" aria-hidden="true"></span>
                                </template>
                                <span class="text-lg font-bold">{{ $t("header.viewAllIn", { name: category.name }) }}<span aria-hidden="true">&nbsp;→</span></span>
                            </NuxtLinkLocale>
                        </div>
                    </div>
                </li>
                <li class="contents">
                    <NuxtLinkLocale
                        :to="allProductsPath()"
                        class="col-start-1 mx-3 flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-semibold text-accent-900 hover:bg-slate-50"
                        :class="focusClass"
                        :style="{ gridRow: groups.length + 1 }"
                        @click="closeCatalogMenu"
                    >
                        {{ $t("header.viewAllProducts") }}
                    </NuxtLinkLocale>
                </li>
            </ul>
        </nav>
    </div>
</template>
