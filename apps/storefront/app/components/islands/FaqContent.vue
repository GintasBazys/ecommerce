<script setup lang="ts">
import type { InfoPageSection } from "~/types/info-page"

import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoQuestionList from "~/components/Shared/InfoQuestionList.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import { FAQ_TOPICS } from "~/utils/faq"

const { localizedPath } = useLocalizedPath()
const shippingPath = computed<string>(() => localizedPath("/shipping"))
const returnsPath = computed<string>(() => localizedPath("/returns"))

const sections: InfoPageSection[] = FAQ_TOPICS.map((topic) => ({ id: topic.id, label: topic.title }))
</script>

<template>
    <InfoPage
        title="Frequently asked questions"
        breadcrumb-label="FAQ"
        intro="Quick answers about orders, delivery, payment and returns."
        :sections="sections"
    >
        <template #actions>
            <NuxtLink :to="shippingPath" class="ui-btn-secondary bg-white">Payment & Shipping</NuxtLink>
            <NuxtLink :to="returnsPath" class="ui-btn-secondary bg-white">Returns & Refunds</NuxtLink>
        </template>

        <InfoSection v-for="topic in FAQ_TOPICS" :id="topic.id" :key="topic.id" :title="topic.title">
            <InfoQuestionList :items="topic.items" />
        </InfoSection>
    </InfoPage>
</template>
