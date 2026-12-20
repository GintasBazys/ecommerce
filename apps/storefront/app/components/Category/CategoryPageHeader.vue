<script setup lang="ts">
import type { BreadcrumbItem } from "~/types/breadcrumbs"
import type { CategoryLink } from "~/types/category-listing"

import AppBreadcrumbs from "~/components/Shared/AppBreadcrumbs.vue"
import CategoryBubble from "~/components/Shared/CategoryBubble.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"

// A short full-width title banner over the category image, followed by links back to the parent category and
// down to the subcategories.
defineProps<{
    breadcrumbItems: BreadcrumbItem[]
    title: string
    description: string
    image: string
    parentLink: CategoryLink | null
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

        <nav v-if="parentLink || childLinks.length" class="mt-4" :aria-label="$t('listing.relatedCategories')">
            <ul class="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                <li v-if="parentLink" class="w-20 shrink-0 sm:w-24">
                    <CategoryBubble :to="parentLink.to" :name="parentLink.label" :image-url="parentLink.imageUrl" back />
                </li>
                <li v-for="link in childLinks" :key="link.id" class="w-20 shrink-0 sm:w-24">
                    <CategoryBubble :to="link.to" :name="link.label" :image-url="link.imageUrl" />
                </li>
            </ul>
        </nav>
    </header>
</template>
