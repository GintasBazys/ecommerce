<script setup lang="ts">
import MainBanner from "~/components/islands/MainBanner.vue"
import { createBreadcrumbSchema, useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"

const route = useRoute()
const { siteName, absoluteUrl } = useSiteIdentity()
const { localizedPath } = useLocalizedPath()
const DeferredLatestPosts = defineLazyHydrationComponent("visible", () => import("@/components/About/LatestPosts.vue"))
const DeferredLatestProducts = defineAsyncComponent(() => import("@/components/Products/LatestProducts.vue"))
const DeferredBestSellers = defineAsyncComponent(() => import("@/components/Products/BestSellers.vue"))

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
    <section>
        <MainBanner />
        <NuxtIsland name="AboutCta" :props="{ linkShown: true, extraSpacerClass: 'pb-0' }" />
        <DeferredLatestProducts />
        <DeferredBestSellers />
        <DeferredLatestPosts :hydrate-on-visible="{ rootMargin: '100px' }" />
    </section>
</template>
