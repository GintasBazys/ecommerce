<script setup lang="ts">
import type { ProductDTO } from "@medusajs/types"
import type { ProductListResponse } from "~/types/product"

import HomeProductRail from "~/components/Home/HomeProductRail.vue"

const { regionStoreId, selectedCountryCode, status: regionStatus } = storeToRefs(useRegionStore())
const { currentLocale } = storeToRefs(useLocaleStore())
const { localizedPath } = useLocalizedPath()

// The on-sale endpoint lists sale products first and then the rest of the catalog; the rail keeps only real offers.
const { data } = await useFetch<ProductListResponse>("/api/products/on-sale", {
    key: "home-on-sale-products",
    params: computed(() => ({
        region_id: regionStoreId.value ?? "",
        country_code: selectedCountryCode.value ?? "",
        locale: currentLocale.value,
        limit: 16,
        offset: 0,
        view: "card"
    })),
    immediate: regionStatus.value === "ready",
    watch: false
})

const saleProducts = computed<ProductDTO[]>(() =>
    (data.value?.products ?? []).filter((product) =>
        product.variants?.some((variant) => variant.calculated_price?.calculated_price?.price_list_type === "sale")
    )
)
</script>

<template>
    <HomeProductRail title="Special offers" :products="saleProducts" :link-to="localizedPath('/special-offers')" link-label="All offers" />
</template>
