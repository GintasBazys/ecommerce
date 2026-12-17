<script setup lang="ts">
import ProductCarousel from "~/components/Product/ProductCarousel.vue"
import { allProductsPath, LIMIT } from "~/utils/consts"

const productStore = useProductStore()
const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())
const { products } = storeToRefs(productStore)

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
    <ProductCarousel :title="$t('home.newArrivals')" :products="products ?? []" :link-to="allProductsPath()" :link-label="$t('home.viewAll')" />
</template>
