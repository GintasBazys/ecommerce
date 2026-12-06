<script setup lang="ts">
import BlogListing from "~/components/Blog/BlogListing.vue"
import { routeParamString } from "~/utils/routeParams"

const route = useRoute()
const categorySlug = computed<string>(() => routeParamString(route.params.slug))
</script>

<template>
    <BlogListing :key="categorySlug" :category-slug="categorySlug" />
</template>
