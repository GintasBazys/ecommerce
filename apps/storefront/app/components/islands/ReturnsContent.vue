<script setup lang="ts">
import type { InfoPageSection, InfoQuestion } from "~/types/info-page"
import type { AppLocale } from "~/utils/locale"

import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoQuestionList from "~/components/Shared/InfoQuestionList.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import { useIslandLocale } from "~/composables/shared/useIslandLocale"
import { INFO_PAGES } from "~/utils/info-pages"

const { locale } = defineProps<{ locale: AppLocale }>()
useIslandLocale(locale)

const sections: InfoPageSection[] = [
    { id: "return-policy", label: "Return policy" },
    { id: "how-to-return", label: "How to return" },
    { id: "damaged-items", label: "Damaged or wrong items" },
    { id: "return-questions", label: "Common questions" }
]

const policy = [
    { label: "Return window", value: "30 days from delivery" },
    { label: "Options", value: "Refund or exchange" },
    { label: "Condition", value: "Unused, with original packaging, tags and accessories" },
    { label: "Not returnable", value: "Final sale, personalized and perishable items" }
]

const steps = [
    {
        title: "Request the return",
        detail: "Sign in to your account, open the order and request a return for the item."
    },
    {
        title: "Pack the item",
        detail: "Use the original packaging where possible and include all tags, accessories and inserts."
    },
    {
        title: "Ship it back",
        detail: "Attach the return label and drop the parcel off with the carrier. We confirm by email when it arrives."
    }
]

const questions: InfoQuestion[] = [
    {
        question: "Do I pay for return shipping?",
        answer: "Domestic returns usually come with a prepaid label. For international returns, the shipping cost may be deducted from your refund, depending on the destination and carrier."
    },
    {
        question: "How long does a refund take?",
        answer: "We process refunds within a few business days of receiving and approving your return. Your bank or payment provider may need extra time to show the funds in your account."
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
                    <dt class="font-semibold text-slate-950">{{ row.label }}</dt>
                    <dd class="text-slate-700">{{ row.value }}</dd>
                </div>
            </dl>
        </InfoSection>

        <InfoSection id="how-to-return" title="How to return an item">
            <ol class="grid gap-4">
                <li v-for="(step, index) in steps" :key="step.title" class="flex gap-4">
                    <span
                        class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-900"
                        aria-hidden="true"
                    >
                        {{ index + 1 }}
                    </span>
                    <div>
                        <h3 class="font-semibold text-slate-950">{{ step.title }}</h3>
                        <p class="mt-0.5 text-base leading-7 text-slate-600">{{ step.detail }}</p>
                    </div>
                </li>
            </ol>
        </InfoSection>

        <InfoSection id="damaged-items" title="Damaged or wrong items">
            <p class="text-base leading-7 text-slate-700">
                If an item arrives damaged, defective or not as ordered, contact us within <strong class="text-slate-950">48 hours</strong> of
                delivery. Include your order number and a few photos of the issue, and we will arrange a replacement, return or refund.
            </p>
        </InfoSection>

        <InfoSection id="return-questions" title="Common questions">
            <InfoQuestionList :items="questions" />
        </InfoSection>
    </InfoPage>
</template>
