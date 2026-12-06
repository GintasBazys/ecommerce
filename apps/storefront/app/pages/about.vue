<script setup lang="ts">
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"
import { INFO_PAGES } from "~/utils/info-pages"

useInfoPageSeo(INFO_PAGES.about)
const { currentLocale } = storeToRefs(useLocaleStore())
</script>

<template>
    <NuxtIsland name="AboutPageContent" :props="{ locale: currentLocale }" />
</template>
