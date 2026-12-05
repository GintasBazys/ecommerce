<script setup lang="ts">
import BlogListing from "~/components/Blog/BlogListing.vue"
import { blogCategoryPath } from "~~/shared/blog"

const route = useRoute()
const { localizedPath } = useLocalizedPath()

// Category filters used to be ?category=<slug>; they now have their own pages.
const legacyCategory = typeof route.query.category === "string" ? route.query.category.trim() : ""

if (legacyCategory) {
    await navigateTo(localizedPath(blogCategoryPath(encodeURIComponent(legacyCategory))), { redirectCode: 301 })
}
</script>

<template>
    <BlogListing />
</template>
