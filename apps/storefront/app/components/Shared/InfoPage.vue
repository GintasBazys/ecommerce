<script setup lang="ts">
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { InfoPageSection } from "~/types/info-page"

import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import InfoHelpCard from "~/components/Shared/InfoHelpCard.vue"

// Shell for the help and policy pages (shipping, returns, FAQ, contact, about, privacy): the blog's compact
// header, a main column, and a side rail with "On this page" links and the support card.
const {
    title,
    intro = "",
    breadcrumbLabel,
    breadcrumbParent = null,
    sections = [],
    updated = "",
    showHelp = true
} = defineProps<{
    title: string
    intro?: string
    breadcrumbLabel: string
    breadcrumbParent?: BreadcrumbItem | null
    sections?: InfoPageSection[]
    updated?: string
    showHelp?: boolean
}>()

const slots = useSlots()
const { localizedPath } = useLocalizedPath()
const hasAside = computed<boolean>(() => sections.length > 0 || showHelp || Boolean(slots.aside))
const breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: "Home", to: localizedPath("/") },
    ...(breadcrumbParent ? [breadcrumbParent] : []),
    { label: breadcrumbLabel }
])
</script>

<template>
    <div class="bg-slate-50 pb-16">
        <div class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 sm:pt-8">
            <AppBreadcrumbs :items="breadcrumbItems" class="mb-5" />

            <header class="mb-6 grid gap-2 sm:mb-8">
                <span class="h-1 w-10 rounded-full bg-amber-500" aria-hidden="true"></span>
                <h1 class="text-3xl leading-tight font-bold tracking-tight text-slate-950 sm:text-4xl">{{ title }}</h1>
                <p v-if="intro" class="max-w-2xl text-base leading-7 text-slate-600">{{ intro }}</p>
                <p v-if="updated" class="text-sm text-slate-500">Last updated {{ updated }}</p>
                <div v-if="$slots.actions" class="mt-2 flex flex-wrap gap-3">
                    <slot name="actions" />
                </div>
            </header>

            <div class="grid gap-8 lg:gap-12" :class="hasAside ? 'lg:grid-cols-[minmax(0,1fr)_18rem]' : 'max-w-5xl'">
                <div class="grid min-w-0 content-start gap-6">
                    <slot />
                </div>

                <aside v-if="hasAside" class="grid content-start gap-5 lg:sticky lg:top-44 lg:self-start">
                    <nav v-if="sections.length" class="hidden rounded-2xl border border-slate-200 bg-white p-5 lg:block" aria-label="On this page">
                        <p class="text-xs font-bold tracking-wider text-slate-500 uppercase">On this page</p>
                        <ol class="mt-3 grid gap-1 text-sm">
                            <li v-for="section in sections" :key="section.id">
                                <a :href="`#${section.id}`" class="block rounded-md py-1 text-slate-700 hover:text-amber-900 hover:underline">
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
