<script setup lang="ts">
import type { HomeContentResponse } from "~~/shared/home-content"

import HomeCategoryTiles from "~/components/Home/HomeCategoryTiles.vue"
import HomeHero from "~/components/Home/HomeHero.vue"
import HomeUspStrip from "~/components/Home/HomeUspStrip.vue"
import { createBreadcrumbSchema, useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"

definePageMeta({
    hidePolicies: true
})

const route = useRoute()
const { siteName, absoluteUrl } = useSiteIdentity()
const { localizedPath } = useLocalizedPath()
const { currentLocale } = storeToRefs(useLocaleStore())

// Above the fold is server rendered; rails and lower sections hydrate when scrolled into view.
const DeferredOnSaleProducts = defineLazyHydrationComponent("visible", () => import("@/components/Products/OnSaleProducts.vue"))
const DeferredBestSellers = defineLazyHydrationComponent("visible", () => import("@/components/Products/BestSellers.vue"))
const DeferredLatestProducts = defineLazyHydrationComponent("visible", () => import("@/components/Products/LatestProducts.vue"))
const DeferredPromoTiles = defineLazyHydrationComponent("visible", () => import("@/components/Home/HomePromoTiles.vue"))
const DeferredLatestPosts = defineLazyHydrationComponent("visible", () => import("@/components/Home/HomeLatestPosts.vue"))
const DeferredSeoContent = defineLazyHydrationComponent("visible", () => import("@/components/Home/HomeSeoContent.vue"))

const { data: homeContent } = await useFetch<HomeContentResponse>("/api/home-content", {
    key: computed(() => `home-content-${currentLocale.value}`),
    query: computed(() => ({ locale: currentLocale.value })),
    default: () => ({ hero: [], hero_side: [], promo: [], seo: null })
})

const fallbackHeading = computed<string>(() => `${siteName.value} online shop`)

useHead({
    title: "Shop | Medusa Commerce"
})

useStructuredData(
    () => [
        {
            "@type": "WebPage",
            "@id": `${absoluteUrl(route.path)}#webpage`,
            name: `${siteName.value} Shop`,
            description: "Browse the latest products, best sellers, and editorial picks across the store.",
            url: absoluteUrl(route.path),
            isPartOf: {
                "@id": `${absoluteUrl()}/#website`
            }
        },
        createBreadcrumbSchema(
            [
                { name: "Home", path: localizedPath("/") },
                { name: "Shop", path: route.path }
            ],
            absoluteUrl
        )
    ],
    "home-structured-data"
)
</script>

<template>
    <div class="bg-slate-50">
        <h1 v-if="!homeContent.seo" class="sr-only">{{ fallbackHeading }}</h1>
        <HomeHero :slides="homeContent.hero" :side-banners="homeContent.hero_side" />
        <HomeUspStrip />
        <HomeCategoryTiles />
        <DeferredOnSaleProducts :hydrate-on-visible="{ rootMargin: '200px' }" />
        <DeferredPromoTiles :banners="homeContent.promo" :hydrate-on-visible="{ rootMargin: '200px' }" />
        <DeferredBestSellers :hydrate-on-visible="{ rootMargin: '200px' }" />
        <DeferredLatestProducts :hydrate-on-visible="{ rootMargin: '200px' }" />
        <DeferredLatestPosts :hydrate-on-visible="{ rootMargin: '200px' }" />
        <DeferredSeoContent v-if="homeContent.seo" class="mt-4" :content="homeContent.seo" :hydrate-on-visible="{ rootMargin: '200px' }" />
    </div>
</template>
