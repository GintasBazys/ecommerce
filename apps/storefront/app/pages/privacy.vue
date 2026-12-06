<script setup lang="ts">
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"
import { INFO_PAGES } from "~/utils/info-pages"

useInfoPageSeo(INFO_PAGES.privacy)
</script>

<template>
    <NuxtIsland name="PrivacyContent" />
</template>
