<script setup lang="ts">
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"

useInfoPageSeo({
    title: "Privacy Policy",
    description: "How Medusa Commerce collects, uses, shares and protects personal data, and how to exercise your data protection rights.",
    path: "/privacy",
    breadcrumbLabel: "Privacy Policy"
})
</script>

<template>
    <NuxtIsland name="PrivacyContent" />
</template>
