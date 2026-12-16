<script setup lang="ts">
import type { InfoPageSection } from "~/types/info-page"

import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoQuestionList from "~/components/Shared/InfoQuestionList.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import { useInfoPage } from "~/composables/shared/useInfoPage"
import { useLocalizedCopy } from "~/composables/shared/useLocalizedCopy"
import { useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"
import { createFaqSchema, FAQ_TOPICS } from "~/utils/faq"

const topics = useLocalizedCopy(FAQ_TOPICS)
const sections: InfoPageSection[] = topics.map((topic) => ({ id: topic.id, label: topic.title }))
const page = useInfoPage("faq")

// Set here rather than in the page so the questions never ship to the browser; island head tags join the page's.
const { pageUrl } = useSiteIdentity()
useStructuredData(() => createFaqSchema(topics, pageUrl(page.path)), "faq-structured-data")
</script>

<template>
    <InfoPage :page="page" :sections="sections">
        <template #actions>
            <NuxtLinkLocale to="/shipping" class="ui-btn-secondary bg-white">{{ $t("info.pages.shipping.title") }}</NuxtLinkLocale>
            <NuxtLinkLocale to="/returns" class="ui-btn-secondary bg-white">{{ $t("info.pages.returns.title") }}</NuxtLinkLocale>
        </template>

        <InfoSection v-for="topic in topics" :id="topic.id" :key="topic.id" :title="topic.title">
            <InfoQuestionList :items="topic.items" />
        </InfoSection>
    </InfoPage>
</template>
