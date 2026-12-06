<script setup lang="ts">
import type { InfoPageSection } from "~/types/info-page"
import type { AppLocale } from "~/utils/locale"

import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoQuestionList from "~/components/Shared/InfoQuestionList.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import { useIslandLocale } from "~/composables/shared/useIslandLocale"
import { useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"
import { createFaqSchema, FAQ_TOPICS } from "~/utils/faq"
import { INFO_PAGES } from "~/utils/info-pages"

const { locale } = defineProps<{ locale: AppLocale }>()
useIslandLocale(locale)

const { localizedPath } = useLocalizedPath()
const shippingPath = computed<string>(() => localizedPath("/shipping"))
const returnsPath = computed<string>(() => localizedPath("/returns"))

const sections: InfoPageSection[] = FAQ_TOPICS.map((topic) => ({ id: topic.id, label: topic.title }))
const page = INFO_PAGES.faq

// Set here rather than in the page so the questions never ship to the browser; island head tags join the page's.
const { absoluteUrl } = useSiteIdentity()
useStructuredData(() => createFaqSchema(FAQ_TOPICS, absoluteUrl(localizedPath(page.path))), "faq-structured-data")
</script>

<template>
    <InfoPage :page="page" :sections="sections">
        <template #actions>
            <NuxtLink :to="shippingPath" class="ui-btn-secondary bg-white">Payment & Shipping</NuxtLink>
            <NuxtLink :to="returnsPath" class="ui-btn-secondary bg-white">Returns & Refunds</NuxtLink>
        </template>

        <InfoSection v-for="topic in FAQ_TOPICS" :id="topic.id" :key="topic.id" :title="topic.title">
            <InfoQuestionList :items="topic.items" />
        </InfoSection>
    </InfoPage>
</template>
