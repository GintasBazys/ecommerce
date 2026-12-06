<script setup lang="ts">
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"
import { INFO_PAGES } from "~/utils/info-pages"

useInfoPageSeo(INFO_PAGES.shipping)
const { currentLocale } = storeToRefs(useLocaleStore())
</script>

<template>
    <NuxtIsland name="ShippingContent" :props="{ locale: currentLocale }" />
</template>
