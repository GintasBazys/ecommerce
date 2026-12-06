<script setup lang="ts">
import { useInfoPageSeo } from "~/composables/shared/useInfoPageSeo"
import { useSiteIdentity } from "~/composables/shared/useStructuredData"
import { createFaqSchema, FAQ_TOPICS } from "~/utils/faq"

const { absoluteUrl } = useSiteIdentity()
const { localizedPath } = useLocalizedPath()

useInfoPageSeo({
    title: "FAQ",
    description: "Answers about order processing, delivery times, payment methods, returns and exchanges at Medusa Commerce.",
    path: "/faq",
    breadcrumbLabel: "FAQ",
    schemas: () => [createFaqSchema(FAQ_TOPICS, absoluteUrl(localizedPath("/faq")))]
})
</script>

<template>
    <NuxtIsland name="FaqContent" />
</template>
