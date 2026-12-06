<script setup lang="ts">
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"

useInfoPageSeo({
    title: "Returns & Refunds",
    description: "Return eligible items within 30 days of delivery. See conditions, how to start a return, and refund timing.",
    path: "/returns",
    breadcrumbLabel: "Returns"
})
</script>

<template>
    <NuxtIsland name="ReturnsContent" />
</template>
