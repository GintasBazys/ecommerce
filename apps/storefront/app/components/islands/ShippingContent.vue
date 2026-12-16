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
    { id: "delivery-options", label: "Delivery options" },
    { id: "order-processing", label: "Order processing" },
    { id: "payment-methods", label: "Payment methods" },
    { id: "shipping-questions", label: "Common questions" }
]

const deliveryOptions = [
    { name: "Standard", time: "5–7 business days", note: "Most domestic orders" },
    { name: "Expedited", time: "2–3 business days", note: "When you need it sooner" },
    { name: "International", time: "Depends on destination", note: "Available to selected countries; customs may add time" }
]

const paymentMethods = ["Visa", "Mastercard", "American Express", "PayPal", "Apple Pay", "Google Pay"]

const questions: InfoQuestion[] = [
    {
        question: "How do I track my order?",
        answer: "When your order ships, we email you a dispatch confirmation with a tracking link so you can follow the parcel to your door."
    },
    {
        question: "Why was my payment declined?",
        answer: "The most common reasons are billing details that do not match your card issuer's records, a security check by your bank or payment provider, or a temporary limit on the card. Check the details and try again, try another method, or contact us."
    },
    {
        question: "Will I pay customs duties on international orders?",
        answer: "Depending on the destination, customs duties, import VAT or other local fees may apply. These are paid by the recipient unless checkout states otherwise."
    }
]
const page = INFO_PAGES.shipping
</script>

<template>
    <InfoPage :page="page" :sections="sections">
        <InfoSection id="delivery-options" title="Delivery options">
            <div class="overflow-x-auto">
                <table class="w-full min-w-120 border-collapse text-left text-sm">
                    <thead>
                        <tr class="border-b border-slate-300 text-ink-primary">
                            <th scope="col" class="py-2 pr-4 font-semibold">Option</th>
                            <th scope="col" class="py-2 pr-4 font-semibold">Delivery time</th>
                            <th scope="col" class="py-2 font-semibold">Notes</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="option in deliveryOptions" :key="option.name" class="border-b border-slate-200 align-top">
                            <th scope="row" class="py-3 pr-4 font-semibold text-ink-primary">{{ option.name }}</th>
                            <td class="py-3 pr-4 text-ink-secondary">{{ option.time }}</td>
                            <td class="py-3 text-ink-muted">{{ option.note }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <p class="mt-4 text-sm leading-6 text-ink-muted">
                Shipping costs are calculated at checkout from your destination, the parcel and the delivery option you choose. You see the
                final price before you pay.
            </p>
        </InfoSection>

        <InfoSection id="order-processing" title="Order processing">
            <div class="richtext">
                <ul>
                    <li>Orders are usually processed within 1–2 business days.</li>
                    <li>You receive an email with tracking details as soon as the parcel leaves our warehouse.</li>
                </ul>
            </div>
        </InfoSection>

        <InfoSection id="payment-methods" title="Payment methods">
            <ul class="flex flex-wrap gap-2" aria-label="Accepted payment methods">
                <li
                    v-for="method in paymentMethods"
                    :key="method"
                    class="rounded-lg border border-slate-200 bg-surface-soft px-3 py-1.5 text-sm font-semibold text-slate-800"
                >
                    {{ method }}
                </li>
            </ul>
            <p class="mt-4 text-base leading-7 text-ink-secondary">
                Payments are handled by trusted payment providers using industry-standard security. We never store your full card details.
                Your order is confirmed by email once the payment is approved.
            </p>
        </InfoSection>

        <InfoSection id="shipping-questions" title="Common questions">
            <InfoQuestionList :items="questions" />
            <p class="mt-4 text-sm text-ink-muted">
                Need to send something back?
                <NuxtLinkLocale to="/returns" class="font-semibold text-accent-900 hover:underline">Read our returns policy</NuxtLinkLocale>
            </p>
        </InfoSection>
    </InfoPage>
</template>
