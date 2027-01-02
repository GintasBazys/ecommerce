<script setup lang="ts">
import ProductCarousel from "~/components/Product/ProductCarousel.vue"
import { allProductsPath } from "~/utils/consts"

const productStore = useProductStore()
const { bestSellers } = storeToRefs(productStore)

await callOnce(() => productStore.fetchBestSellers())
</script>

<template>
    <ProductCarousel :title="$t('home.bestsellers')" :products="bestSellers ?? []" :link-to="allProductsPath()" :link-label="$t('home.viewAll')" />
</template>
