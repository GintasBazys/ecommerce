<script setup lang="ts">
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"
import { INFO_PAGES } from "~/utils/info-pages"

// The questions, and the FAQPage structured data built from them, live in the server-only island.
useInfoPageSeo(INFO_PAGES.faq)

const { locale } = useI18n()
</script>

<template>
    <NuxtIsland name="FaqContent" :props="{ locale }" />
</template>
