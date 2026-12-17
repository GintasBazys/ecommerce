<script setup lang="ts">
import type { HomeContentResponse } from "~~/shared/home-content"

import HomeCategoryTiles from "~/components/Home/HomeCategoryTiles.vue"
import HomeHero from "~/components/Home/HomeHero.vue"
import HomeUspStrip from "~/components/Home/HomeUspStrip.vue"
import { useMedusaLocale } from "~/composables/shared/useMedusaLocale"
import { createBreadcrumbSchema, useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"

const { t } = useI18n()

definePageMeta({
    hidePolicies: true
})

const { siteName, websiteId, pageUrl } = useSiteIdentity()

// Above the fold is server rendered; rails and lower sections hydrate when scrolled into view.
const DeferredOnSaleProducts = defineLazyHydrationComponent("visible", () => import("@/components/Products/OnSaleProducts.vue"))
const DeferredBestSellers = defineLazyHydrationComponent("visible", () => import("@/components/Products/BestSellers.vue"))
const DeferredLatestProducts = defineLazyHydrationComponent("visible", () => import("@/components/Products/LatestProducts.vue"))
const DeferredPromoTiles = defineLazyHydrationComponent("visible", () => import("@/components/Home/HomePromoTiles.vue"))
const DeferredLatestPosts = defineLazyHydrationComponent("visible", () => import("@/components/Home/HomeLatestPosts.vue"))
const DeferredSeoContent = defineLazyHydrationComponent("visible", () => import("@/components/Home/HomeSeoContent.vue"))

const locale = useMedusaLocale()
const { data: homeContent } = await useFetch<HomeContentResponse>("/api/home-content", {
    key: `home-content-${locale}`,
    query: { locale },
    default: () => ({ hero: [], hero_side: [], promo: [], seo: null })
})

const fallbackHeading = computed<string>(() => t("home.fallbackHeading", { site: siteName.value }))

useHead({
    title: `${t("home.metaTitle")} | Medusa Commerce`
})

useStructuredData(
    () => [
        {
            "@type": "WebPage",
            "@id": `${pageUrl("/")}#webpage`,
            name: `${siteName.value} ${t("home.metaTitle")}`,
            description: t("home.metaDescription"),
            url: pageUrl("/"),
            isPartOf: {
                "@id": websiteId.value
            }
        },
        createBreadcrumbSchema(
            [
                { name: t("nav.home"), path: "/" },
                { name: "Shop", path: "/" }
            ],
            pageUrl
        )
    ],
    "home-structured-data"
)
</script>

<template>
    <div class="bg-surface-soft">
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
