<script setup lang="ts">
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"

useInfoPageSeo({
    title: "About us",
    description: "Medusa Commerce has sold a curated range of everyday products online since 2012, with support from our team in Vilnius.",
    path: "/about",
    breadcrumbLabel: "About"
})
</script>

<template>
    <NuxtIsland name="AboutPageContent" />
</template>
