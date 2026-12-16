<script setup lang="ts">
import type { InfoPageSection } from "~/types/info-page"

import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoQuestionList from "~/components/Shared/InfoQuestionList.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import { useIslandLocale } from "~/composables/shared/useIslandLocale"
import { useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"
import { createFaqSchema, FAQ_TOPICS } from "~/utils/faq"
import { INFO_PAGES } from "~/utils/info-pages"

const { locale = "en" } = defineProps<{ locale?: string }>()
await useIslandLocale(locale)

const sections: InfoPageSection[] = FAQ_TOPICS.map((topic) => ({ id: topic.id, label: topic.title }))
const page = INFO_PAGES.faq

// Set here rather than in the page so the questions never ship to the browser; island head tags join the page's.
const { pageUrl } = useSiteIdentity()
useStructuredData(() => createFaqSchema(FAQ_TOPICS, pageUrl(page.path)), "faq-structured-data")
</script>

<template>
    <InfoPage :page="page" :sections="sections">
        <template #actions>
            <NuxtLinkLocale to="/shipping" class="ui-btn-secondary bg-white">Payment & Shipping</NuxtLinkLocale>
            <NuxtLinkLocale to="/returns" class="ui-btn-secondary bg-white">Returns & Refunds</NuxtLinkLocale>
        </template>

        <InfoSection v-for="topic in FAQ_TOPICS" :id="topic.id" :key="topic.id" :title="topic.title">
            <InfoQuestionList :items="topic.items" />
        </InfoSection>
    </InfoPage>
</template>
