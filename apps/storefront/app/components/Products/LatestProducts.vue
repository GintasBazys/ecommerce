<script setup lang="ts">
import ProductCarousel from "~/components/Product/ProductCarousel.vue"
import { ALL_PRODUCTS_URL_HANDLE, LIMIT } from "~/utils/consts"

const productStore = useProductStore()
const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())
const { products } = storeToRefs(productStore)
const { localizedPath } = useLocalizedPath()

await callOnce(async () => {
    if (regionStatus.value !== "ready") {
        return
    }

    await productStore.fetchData(regionStoreId.value ?? "", selectedCountryCode.value ?? "", {
        limit: LIMIT * 2,
        view: "card"
    })
})
</script>

<template>
    <ProductCarousel title="New arrivals" :products="products ?? []" :link-to="localizedPath(ALL_PRODUCTS_URL_HANDLE)" link-label="View all" />
</template>
