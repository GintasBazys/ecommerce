<script setup lang="ts">
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"

useInfoPageSeo({
    title: "Payment & Shipping",
    description: "Delivery times, shipping costs, order processing and accepted payment methods at Medusa Commerce.",
    path: "/shipping",
    breadcrumbLabel: "Payment & Shipping"
})
</script>

<template>
    <NuxtIsland name="ShippingContent" />
</template>
