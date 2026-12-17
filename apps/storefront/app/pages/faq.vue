<script setup lang="ts">
import LocaleIsland from "~/components/Shared/LocaleIsland.vue"
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"
import { INFO_PAGES } from "~/utils/info-pages"

// The questions, and the FAQPage structured data built from them, live in the server-only island.
useInfoPageSeo(INFO_PAGES.faq)
</script>

<template>
    <LocaleIsland name="FaqContent" />
</template>
