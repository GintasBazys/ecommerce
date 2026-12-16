<script setup lang="ts">
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"
import { INFO_PAGES } from "~/utils/info-pages"

useInfoPageSeo(INFO_PAGES.returns)

const { locale } = useI18n()
</script>

<template>
    <NuxtIsland name="ReturnsContent" :props="{ locale }" />
</template>
