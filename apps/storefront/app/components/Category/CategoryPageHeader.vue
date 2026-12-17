<script setup lang="ts">
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { CategoryLink } from "~/types/category-listing"

import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"

// A short full-width title banner over the category image, followed by subcategory links.
defineProps<{
    breadcrumbItems: BreadcrumbItem[]
    title: string
    description: string
    image: string
    childLinks: CategoryLink[]
}>()
</script>

<template>
    <header class="mb-6">
        <AppBreadcrumbs :items="breadcrumbItems" class="mb-4" />

        <div class="relative isolate overflow-hidden rounded-2xl bg-slate-900">
            <NuxtImage
                :src="image"
                alt=""
                width="1280"
                height="320"
                sizes="xs:100vw xl:1280px"
                format="webp"
                quality="70"
                loading="eager"
                fetchpriority="high"
                preload
                class="absolute inset-0 -z-10 h-full w-full object-cover"
            />
            <div class="absolute inset-0 -z-10 bg-linear-to-r from-slate-950/85 via-slate-950/60 to-slate-950/25" aria-hidden="true"></div>

            <div class="flex min-h-36 flex-col justify-center px-5 py-6 sm:min-h-44 sm:px-8 lg:px-10">
                <h1 class="text-3xl leading-tight font-bold tracking-tight text-white sm:text-4xl">{{ title }}</h1>
                <p v-if="description" class="mt-2 max-w-3xl text-sm leading-6 text-slate-100 sm:text-base sm:leading-7">
                    {{ description }}
                </p>
            </div>
        </div>

        <nav v-if="childLinks.length" class="mt-4" :aria-label="$t('listing.subcategories')">
            <ul class="flex flex-wrap gap-2">
                <li v-for="link in childLinks" :key="link.id">
                    <NuxtLinkLocale
                        :to="link.to"
                        class="inline-flex min-h-10 items-center rounded-full border border-slate-200 bg-white px-4 text-sm font-medium text-ink-secondary transition hover:border-accent-300 hover:text-accent-900 focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
                    >
                        {{ link.label }}
                    </NuxtLinkLocale>
                </li>
            </ul>
        </nav>
    </header>
</template>
