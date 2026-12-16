<script setup lang="ts">
import type { InfoPageSection, InfoQuestion } from "~/types/info-page"

import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoQuestionList from "~/components/Shared/InfoQuestionList.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import { useIslandLocale } from "~/composables/shared/useIslandLocale"
import { INFO_PAGES } from "~/utils/info-pages"

const { locale = "en" } = defineProps<{ locale?: string }>()
await useIslandLocale(locale)

const sections: InfoPageSection[] = [
    { id: "return-policy", label: "Return policy" },
    { id: "how-to-return", label: "How to return" },
    { id: "damaged-items", label: "Damaged or wrong items" },
    { id: "return-questions", label: "Common questions" }
]

const policy = [
    { label: "Return window", value: "30 days from delivery" },
    { label: "Refund", value: "To your original payment method. Want something else? Return it and place a new order" },
    { label: "Condition", value: "Unused, with original packaging, tags and accessories" },
    { label: "Not returnable", value: "Final sale, personalized and perishable items (marked on the product page)" },
    { label: "Return shipping", value: "Free: we email you a prepaid return label" }
]

const steps = [
    {
        title: "Request the return",
        detail: "Sign in to your account, open the order and request a return for the item. Checked out as a guest? Create an account with the email you ordered with, then open the order from the order status page. You can cancel a request until we receive the parcel.",
        link: { to: "/account/orders", label: "Go to your orders" }
    },
    {
        title: "Pack the item",
        detail: "We review the request and email you a prepaid return label, or explain why we can't accept it. Use the original packaging where possible and include all tags, accessories and inserts."
    },
    {
        title: "Ship it back",
        detail: "Attach the return label and drop the parcel off with the carrier within 14 days of receiving the label. We confirm by email when it arrives."
    },
    {
        title: "Get your refund",
        detail: "Once we've checked the items, we refund your original payment method and email you. The order page in your account shows the return and refund status."
    }
]

const questions: InfoQuestion[] = [
    {
        question: "Do I pay for return shipping?",
        answer: "No. Returns are free: once we approve your request, we email you a prepaid return label."
    },
    {
        question: "How long does a refund take?",
        answer: "We refund within a few business days of receiving and checking your return, and email you as soon as the refund is issued. You can also see it on the order in your account. Your bank or payment provider may need extra time to show the funds."
    },
    {
        question: "I am not sure whether my item can be returned. What should I do?",
        answer: "Contact us before sending it back and we will confirm whether the item is eligible."
    }
]
const page = INFO_PAGES.returns
</script>

<template>
    <InfoPage :page="page" :sections="sections">
        <InfoSection id="return-policy" title="Return policy">
            <dl class="divide-y divide-slate-200 border-y border-slate-200 text-sm sm:text-base">
                <div v-for="row in policy" :key="row.label" class="grid gap-1 py-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4">
                    <dt class="font-semibold text-ink-primary">{{ row.label }}</dt>
                    <dd class="text-ink-secondary">{{ row.value }}</dd>
                </div>
            </dl>
        </InfoSection>

        <InfoSection id="how-to-return" title="How to return an item">
            <ol class="grid gap-4">
                <li v-for="(step, index) in steps" :key="step.title" class="flex gap-4">
                    <span
                        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-100 text-sm font-bold text-accent-900"
                        aria-hidden="true"
                    >
                        {{ index + 1 }}
                    </span>
                    <div>
                        <h3 class="font-semibold text-ink-primary">{{ step.title }}</h3>
                        <p class="mt-0.5 text-base leading-7 text-ink-muted">{{ step.detail }}</p>
                        <NuxtLinkLocale
                            v-if="step.link"
                            :to="step.link.to"
                            class="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-ink-primary underline underline-offset-2"
                        >
                            {{ step.link.label }}
                        </NuxtLinkLocale>
                    </div>
                </li>
            </ol>
        </InfoSection>

        <InfoSection id="damaged-items" title="Damaged or wrong items">
            <p class="text-base leading-7 text-ink-secondary">
                If an item arrives damaged, defective or not as ordered, contact us within <strong class="text-ink-primary">48 hours</strong> of
                delivery. Include your order number and a few photos of the issue, and we will arrange a replacement, return or refund.
            </p>
        </InfoSection>

        <InfoSection id="return-questions" title="Common questions">
            <InfoQuestionList :items="questions" />
        </InfoSection>
    </InfoPage>
</template>
