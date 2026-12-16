<script setup lang="ts">
import LocaleIsland from "~/components/Shared/LocaleIsland.vue"
import { useInfoPage } from "~/composables/shared/useInfoPage"
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"

useInfoPageSeo(useInfoPage("returns"))
</script>

<template>
    <LocaleIsland name="ReturnsContent" />
</template>
