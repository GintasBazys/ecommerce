<script setup lang="ts">
import type { OnSaleProductsResponse } from "~~/shared/on-sale"

import ProductCarousel from "~/components/Product/ProductCarousel.vue"
import { useApi } from "~/composables/shared/useApi"

const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())

// The newest offers; the on-sale endpoint only returns products priced from a sale price list.
const { data } = await useApi<OnSaleProductsResponse>("/api/products/on-sale", {
    key: "home-on-sale-products",
    params: computed(() => ({
        region_id: regionStoreId.value ?? "",
        country_code: selectedCountryCode.value ?? "",
        limit: 16,
        offset: 0,
        sort: "newest"
    })),
    immediate: regionStatus.value === "ready",
    watch: false
})
</script>

<template>
    <ProductCarousel :title="$t('nav.specialOffers')" :products="data?.products ?? []" link-to="/special-offers" :link-label="$t('home.allOffers')" />
</template>
