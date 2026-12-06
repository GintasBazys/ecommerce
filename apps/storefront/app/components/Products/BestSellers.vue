<script setup lang="ts">
import ProductCarousel from "~/components/Product/ProductCarousel.vue"
import { ALL_PRODUCTS_URL_HANDLE, LIMIT } from "~/utils/consts"

const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())
const productStore = useProductStore()
const { bestSellers } = storeToRefs(productStore)
const { localizedPath } = useLocalizedPath()

await callOnce(async () => {
    if (regionStatus.value !== "ready") {
        return
    }

    await productStore.fetchBestSellers(regionStoreId.value ?? "", selectedCountryCode.value ?? "", {
        limit: LIMIT * 2,
        view: "card"
    })
})
</script>

<template>
    <ProductCarousel title="Bestsellers" :products="bestSellers ?? []" :link-to="localizedPath(ALL_PRODUCTS_URL_HANDLE)" link-label="View all" />
</template>
