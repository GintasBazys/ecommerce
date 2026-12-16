<script setup lang="ts">
// A server island in the current language. Islands render in their own request, outside the page's route;
// rendering this one at the locale's home URL lets @nuxtjs/i18n detect the language from the path as on any
// page, so the island's links and text follow it. The home URL (not the page's own) keeps one cached island
// payload per language instead of one per page.
import type { NuxtAppLiterals } from "#app"

const { name } = defineProps<{ name: NuxtAppLiterals["islandName"] }>()
const localePath = useLocalePath()
</script>

<template>
    <NuxtIsland :name="name" :context="{ url: localePath('/') }" />
</template>
