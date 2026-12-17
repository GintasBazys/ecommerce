<script setup lang="ts">
import { NuxtLinkLocale } from "#components"
import { getPaginationItems } from "~/utils/pagination"

// Numbered pagination. With `pageHref` every page is a real link, so listings stay crawlable;
// without it the controls are buttons that update `v-model:page`, for lists that page in place
// (account orders and addresses). Both modes render the same markup apart from the element.
// Links go through <NuxtLinkLocale>, so `pageHref` may return the English path or the current route's own path.
const page = defineModel<number>("page", { required: true })
const { totalPages, pageHref = undefined, label = undefined } = defineProps<{
    totalPages: number
    pageHref?: (_page: number) => string
    label?: string
}>()

const items = computed(() => getPaginationItems(page.value, totalPages))

const ITEM_CLASS =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden motion-reduce:transition-none"
const STEP_CLASS = `${ITEM_CLASS} border-slate-300 bg-white text-slate-800 hover:border-accent-300 hover:text-accent-900`
const PAGE_CLASS = `${ITEM_CLASS} border-slate-200 bg-white text-ink-secondary hover:border-accent-300 hover:text-accent-900`
const CURRENT_CLASS = `${ITEM_CLASS} border-brand bg-brand text-white`

const nav = useTemplateRef<HTMLElement>("nav")

// Each control is a link in link mode and a button otherwise; `controlAttrs` gives what takes it to `target`.
const controlTag = computed(() => (pageHref ? NuxtLinkLocale : "button"))

function controlAttrs(target: number, rel?: "prev" | "next") {
    return pageHref ? { to: pageHref(target), rel } : { type: "button" as const, onClick: () => goTo(target) }
}

// Paging in place re-renders the clicked control (it becomes the current page, or Previous/Next disappears
// at the ends), so focus moves to the new current page instead of falling back to the document.
async function goTo(target: number): Promise<void> {
    page.value = target
    await nextTick()
    nav.value?.querySelector<HTMLElement>('[aria-current="page"]')?.focus()
}
</script>

<template>
    <nav v-if="totalPages > 1" ref="nav" class="flex flex-wrap items-center justify-center gap-2" :aria-label="label ?? $t('pagination.label')">
        <component :is="controlTag" v-if="page > 1" v-bind="controlAttrs(page - 1, 'prev')" :class="STEP_CLASS">
            <span aria-hidden="true">←</span>
            <span class="ml-1">{{ $t("pagination.previous") }}</span>
        </component>

        <template v-for="(item, index) in items" :key="`${item}-${index}`">
            <span v-if="item === 'gap'" class="px-1 text-slate-400" aria-hidden="true">…</span>
            <span v-else-if="item === page" aria-current="page" :tabindex="pageHref ? undefined : -1" :class="CURRENT_CLASS">{{ item }}</span>
            <component :is="controlTag" v-else v-bind="controlAttrs(item)" :aria-label="$t('pagination.page', { page: item })" :class="PAGE_CLASS">{{ item }}</component>
        </template>

        <component :is="controlTag" v-if="page < totalPages" v-bind="controlAttrs(page + 1, 'next')" :class="STEP_CLASS">
            <span class="mr-1">{{ $t("pagination.next") }}</span>
            <span aria-hidden="true">→</span>
        </component>
    </nav>
</template>
