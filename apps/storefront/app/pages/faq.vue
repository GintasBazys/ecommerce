<script setup lang="ts">
import LocaleIsland from "~/components/Shared/LocaleIsland.vue"
import { useInfoPage } from "~/composables/shared/useInfoPage"
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"

// The questions, and the FAQPage structured data built from them, live in the server-only island.
useInfoPageSeo(useInfoPage("faq"))
</script>

<template>
    <LocaleIsland name="FaqContent" />
</template>
