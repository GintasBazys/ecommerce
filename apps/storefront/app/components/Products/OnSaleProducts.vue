<script setup lang="ts">
import type { OnSaleProductsResponse } from "~~/shared/on-sale"

import ProductCarousel from "~/components/Product/ProductCarousel.vue"

const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())
const { currentLocale } = storeToRefs(useLocaleStore())
const { localizedPath } = useLocalizedPath()

// The newest offers; the on-sale endpoint only returns products priced from a sale price list.
const { data } = await useFetch<OnSaleProductsResponse>("/api/products/on-sale", {
    key: "home-on-sale-products",
    params: computed(() => ({
        region_id: regionStoreId.value ?? "",
        country_code: selectedCountryCode.value ?? "",
        locale: currentLocale.value,
        limit: 16,
        offset: 0,
        sort: "newest"
    })),
    immediate: regionStatus.value === "ready",
    watch: false
})

</script>

<template>
    <ProductCarousel title="Special offers" :products="data?.products ?? []" :link-to="localizedPath('/special-offers')" link-label="All offers" />
</template>
