<script setup lang="ts">
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { InfoPageSection } from "~/types/info-page"
import type { InfoPageContent } from "~/utils/info-pages"

import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import InfoHelpCard from "~/components/Shared/InfoHelpCard.vue"
import PageHeader from "~/components/Shared/PageHeader.vue"

// Shell for the help and policy pages (shipping, returns, FAQ, contact, about, privacy): the blog's compact
// header, a main column, and a side rail with "On this page" links and the support card. Heading, intro and
// breadcrumb come from the page's `info.pages` copy (useInfoPage); a sub-page (an order's status) overrides the trail and intro.
const {
    page,
    intro = null,
    breadcrumbs = null,
    sections = [],
    updated = "",
    showHelp = true
} = defineProps<{
    page: InfoPageContent
    // Defaults to the page's intro; "" hides it.
    intro?: string | null
    // The trail after "Home"; defaults to the page's breadcrumb label.
    breadcrumbs?: BreadcrumbItem[] | null
    sections?: InfoPageSection[]
    updated?: string
    showHelp?: boolean
}>()

const slots = useSlots()
const { t } = useI18n()
const hasAside = computed<boolean>(() => sections.length > 0 || showHelp || Boolean(slots.aside))
const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: t("nav.home"), to: "/" },
    ...(breadcrumbs ?? [{ label: page.breadcrumbLabel }])
])
const introText = computed<string>(() => intro ?? page.intro)
</script>

<template>
    <div class="bg-surface-soft pb-16">
        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <AppBreadcrumbs :items="breadcrumbItems" class="mb-5" />

            <PageHeader :title="page.title" :intro="introText">
                <p v-if="updated" class="text-ink-subtle text-sm">{{ $t("info.lastUpdated", { date: updated }) }}</p>
                <div v-if="$slots.actions" class="mt-2 flex flex-wrap gap-3">
                    <slot name="actions" />
                </div>
            </PageHeader>

            <div class="grid grid-cols-1 gap-8 lg:gap-12" :class="hasAside ? 'lg:grid-cols-[minmax(0,1fr)_18rem]' : 'max-w-5xl'">
                <!-- grid-cols-1 (minmax(0, 1fr)) keeps wide content such as tables from stretching the column; they scroll inside instead. -->
                <div class="grid min-w-0 grid-cols-1 content-start gap-6">
                    <slot />
                </div>

                <aside v-if="hasAside" class="grid content-start gap-5 lg:sticky lg:top-44 lg:self-start">
                    <nav
                        v-if="sections.length"
                        class="hidden rounded-2xl border border-slate-200 bg-white p-5 lg:block"
                        :aria-label="$t('info.onThisPage')"
                    >
                        <p class="text-ink-subtle text-xs font-bold tracking-wider uppercase">{{ $t("info.onThisPage") }}</p>
                        <ol class="mt-3 grid gap-1 text-sm">
                            <li v-for="section in sections" :key="section.id">
                                <a
                                    :href="`#${section.id}`"
                                    class="text-ink-secondary hover:text-accent-900 block rounded-md py-1 hover:underline"
                                >
                                    {{ section.label }}
                                </a>
                            </li>
                        </ol>
                    </nav>
                    <slot name="aside" />
                    <InfoHelpCard v-if="showHelp" />
                </aside>
            </div>
        </div>
    </div>
</template>
