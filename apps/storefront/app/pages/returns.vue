<script setup lang="ts">
import LocaleIsland from "~/components/Shared/LocaleIsland.vue"
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"
import { INFO_PAGES } from "~/utils/info-pages"

useInfoPageSeo(INFO_PAGES.returns)
</script>

<template>
    <LocaleIsland name="ReturnsContent" />
</template>
