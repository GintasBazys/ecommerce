<script setup lang="ts">
import BlogListing from "~/components/Blog/BlogListing.vue"
import { getCanonicalRouteParam } from "~/utils/locale"

const route = useRoute()
const categorySlug = computed<string>(() => getCanonicalRouteParam(route.params.slug))
</script>

<template>
    <BlogListing :key="categorySlug" :category-slug="categorySlug" />
</template>
