<script setup lang="ts">
import ProductCarousel from "~/components/Product/ProductCarousel.vue"
import { allProductsPath } from "~/utils/consts"

const productStore = useProductStore()
const { products } = storeToRefs(productStore)

await callOnce(() => productStore.fetchData())
</script>

<template>
    <ProductCarousel :title="$t('home.newArrivals')" :products="products ?? []" :link-to="allProductsPath()" :link-label="$t('home.viewAll')" />
</template>
