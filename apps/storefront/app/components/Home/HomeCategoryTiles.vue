<script setup lang="ts">
import type { NavigationCategory } from "~/types/navigation"

import HomeSectionHeading from "~/components/Home/HomeSectionHeading.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { ALL_PRODUCTS_URL_HANDLE, CATEGORY_HANDLE } from "~/utils/consts"

const MAX_TILES = 16

const { categories } = storeToRefs(useProductStore())
const { localizedPath } = useLocalizedPath()
const headingId = useId()
const sectionRef = useTemplateRef<HTMLElement>("sectionRef")
// Categories whose image failed to load show their initial instead of an empty circle.
const failedImageIds = ref<Set<string>>(new Set())

function markImageFailed(categoryId: string): void {
    failedImageIds.value = new Set(failedImageIds.value).add(categoryId)
}

// An image can fail before hydration attaches the error listener, so check once on mount too.
onMounted(() => {
    sectionRef.value?.querySelectorAll<HTMLImageElement>("img[data-category-id]").forEach((image) => {
        if (image.complete && image.naturalWidth === 0 && image.dataset.categoryId) {
            markImageFailed(image.dataset.categoryId)
        }
    })
})

const topLevelCategories = computed<NavigationCategory[]>(() => {
    const ids = new Set(categories.value.map((category) => category.id))
    return categories.value.filter((category) => !category.parentId || !ids.has(category.parentId)).slice(0, MAX_TILES)
})
</script>

<template>
    <section v-if="topLevelCategories.length" ref="sectionRef" class="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:pt-8" :aria-labelledby="headingId">
        <HomeSectionHeading :id="headingId" title="Shop by category" :link-to="localizedPath(ALL_PRODUCTS_URL_HANDLE)" link-label="All products" />
        <ul class="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-8 lg:overflow-visible lg:px-0">
            <li v-for="category in topLevelCategories" :key="category.id" class="w-24 shrink-0 lg:w-auto">
                <NuxtLink
                    :to="localizedPath(`${CATEGORY_HANDLE}/${category.handle}`)"
                    class="group flex flex-col items-center gap-2 rounded-2xl p-1 text-center focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:outline-hidden"
                >
                    <span class="relative block aspect-square w-full overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-200 transition group-hover:ring-2 group-hover:ring-amber-400">
                        <NuxtImage
                            v-if="category.imageUrl && !failedImageIds.has(category.id)"
                            :src="category.imageUrl"
                            :data-category-id="category.id"
                            alt=""
                            width="200"
                            height="200"
                            sizes="96px lg:140px"
                            loading="lazy"
                            class="h-full w-full object-cover"
                            @error="markImageFailed(category.id)"
                        />
                        <span v-else class="flex h-full w-full items-center justify-center text-2xl font-bold text-slate-400" aria-hidden="true">
                            {{ category.name.charAt(0) }}
                        </span>
                    </span>
                    <span class="line-clamp-2 text-sm leading-5 font-semibold text-slate-800 group-hover:text-amber-900">{{ category.name }}</span>
                </NuxtLink>
            </li>
        </ul>
    </section>
</template>
