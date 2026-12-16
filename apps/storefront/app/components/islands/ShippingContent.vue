<script setup lang="ts">
import type { InfoPageSection, InfoQuestion } from "~/types/info-page"

import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoQuestionList from "~/components/Shared/InfoQuestionList.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import { useInfoPage } from "~/composables/shared/useInfoPage"
import { useLocalizedCopy } from "~/composables/shared/useLocalizedCopy"

type ShippingCopy = {
    sections: Record<"deliveryOptions" | "orderProcessing" | "paymentMethods" | "questions", string>
    table: { option: string; time: string; notes: string }
    deliveryOptions: { name: string; time: string; note: string }[]
    shippingCost: string
    processing: string[]
    paymentMethodsLabel: string
    paymentText: string
    questions: InfoQuestion[]
    returnsPrompt: string
    returnsLink: string
}

const paymentMethods = ["Visa", "Mastercard", "American Express", "PayPal", "Apple Pay", "Google Pay"]

const copy = useLocalizedCopy<ShippingCopy>({
    en: {
        sections: {
            deliveryOptions: "Delivery options",
            orderProcessing: "Order processing",
            paymentMethods: "Payment methods",
            questions: "Common questions"
        },
        table: { option: "Option", time: "Delivery time", notes: "Notes" },
        deliveryOptions: [
            { name: "Standard", time: "5–7 business days", note: "Most domestic orders" },
            { name: "Expedited", time: "2–3 business days", note: "When you need it sooner" },
            { name: "International", time: "Depends on destination", note: "Available to selected countries; customs may add time" }
        ],
        shippingCost:
            "Shipping costs are calculated at checkout from your destination, the parcel and the delivery option you choose. You see the final price before you pay.",
        processing: [
            "Orders are usually processed within 1–2 business days.",
            "You receive an email with tracking details as soon as the parcel leaves our warehouse."
        ],
        paymentMethodsLabel: "Accepted payment methods",
        paymentText:
            "Payments are handled by trusted payment providers using industry-standard security. We never store your full card details. Your order is confirmed by email once the payment is approved.",
        questions: [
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
        ],
        returnsPrompt: "Need to send something back?",
        returnsLink: "Read our returns policy"
    },
    lt: {
        sections: {
            deliveryOptions: "Pristatymo būdai",
            orderProcessing: "Užsakymų vykdymas",
            paymentMethods: "Mokėjimo būdai",
            questions: "Dažni klausimai"
        },
        table: { option: "Būdas", time: "Pristatymo laikas", notes: "Pastabos" },
        deliveryOptions: [
            { name: "Standartinis", time: "5–7 darbo dienos", note: "Daugumai užsakymų šalies viduje" },
            { name: "Skubus", time: "2–3 darbo dienos", note: "Kai prekės reikia greičiau" },
            { name: "Tarptautinis", time: "Priklauso nuo šalies", note: "Pristatome į pasirinktas šalis; muitinė gali pailginti terminą" }
        ],
        shippingCost:
            "Pristatymo kaina apskaičiuojama atsiskaitant pagal paskirties vietą, siuntą ir pasirinktą pristatymo būdą. Galutinę kainą matote prieš mokėdami.",
        processing: [
            "Užsakymai paprastai įvykdomi per 1–2 darbo dienas.",
            "Kai siunta išvyksta iš mūsų sandėlio, el. paštu gaunate sekimo informaciją."
        ],
        paymentMethodsLabel: "Priimami mokėjimo būdai",
        paymentText:
            "Mokėjimus apdoroja patikimi mokėjimo paslaugų teikėjai, taikantys pramonės standartus atitinkančias saugumo priemones. Mes niekada nesaugome visų jūsų kortelės duomenų. Kai mokėjimas patvirtinamas, užsakymą patvirtiname el. paštu.",
        questions: [
            {
                question: "Kaip sekti savo užsakymą?",
                answer: "Kai užsakymas išsiunčiamas, el. paštu atsiunčiame patvirtinimą su sekimo nuoroda, kad galėtumėte sekti siuntą iki pat durų."
            },
            {
                question: "Kodėl mano mokėjimas buvo atmestas?",
                answer: "Dažniausios priežastys: mokėtojo duomenys nesutampa su kortelę išdavusio banko duomenimis, banko ar mokėjimo paslaugų teikėjo saugumo patikra arba laikinas kortelės limitas. Patikrinkite duomenis ir bandykite dar kartą, pasirinkite kitą būdą arba susisiekite su mumis."
            },
            {
                question: "Ar už tarptautinius užsakymus reikės mokėti muitą?",
                answer: "Priklausomai nuo šalies, gali būti taikomi muitai, importo PVM ar kiti vietiniai mokesčiai. Juos moka gavėjas, nebent atsiskaitant nurodyta kitaip."
            }
        ],
        returnsPrompt: "Reikia ką nors grąžinti?",
        returnsLink: "Skaitykite grąžinimo taisykles"
    }
})

const sections: InfoPageSection[] = [
    { id: "delivery-options", label: copy.sections.deliveryOptions },
    { id: "order-processing", label: copy.sections.orderProcessing },
    { id: "payment-methods", label: copy.sections.paymentMethods },
    { id: "shipping-questions", label: copy.sections.questions }
]
const page = useInfoPage("shipping")
</script>

<template>
    <InfoPage :page="page" :sections="sections">
        <InfoSection id="delivery-options" :title="copy.sections.deliveryOptions">
            <div class="overflow-x-auto">
                <table class="w-full min-w-120 border-collapse text-left text-sm">
                    <thead>
                        <tr class="border-b border-slate-300 text-ink-primary">
                            <th scope="col" class="py-2 pr-4 font-semibold">{{ copy.table.option }}</th>
                            <th scope="col" class="py-2 pr-4 font-semibold">{{ copy.table.time }}</th>
                            <th scope="col" class="py-2 font-semibold">{{ copy.table.notes }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="option in copy.deliveryOptions" :key="option.name" class="border-b border-slate-200 align-top">
                            <th scope="row" class="py-3 pr-4 font-semibold text-ink-primary">{{ option.name }}</th>
                            <td class="py-3 pr-4 text-ink-secondary">{{ option.time }}</td>
                            <td class="py-3 text-ink-muted">{{ option.note }}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <p class="mt-4 text-sm leading-6 text-ink-muted">{{ copy.shippingCost }}</p>
        </InfoSection>

        <InfoSection id="order-processing" :title="copy.sections.orderProcessing">
            <div class="richtext">
                <ul>
                    <li v-for="line in copy.processing" :key="line">{{ line }}</li>
                </ul>
            </div>
        </InfoSection>

        <InfoSection id="payment-methods" :title="copy.sections.paymentMethods">
            <ul class="flex flex-wrap gap-2" :aria-label="copy.paymentMethodsLabel">
                <li
                    v-for="method in paymentMethods"
                    :key="method"
                    class="rounded-lg border border-slate-200 bg-surface-soft px-3 py-1.5 text-sm font-semibold text-slate-800"
                >
                    {{ method }}
                </li>
            </ul>
            <p class="mt-4 text-base leading-7 text-ink-secondary">{{ copy.paymentText }}</p>
        </InfoSection>

        <InfoSection id="shipping-questions" :title="copy.sections.questions">
            <InfoQuestionList :items="copy.questions" />
            <p class="mt-4 text-sm text-ink-muted">
                {{ copy.returnsPrompt }}
                <NuxtLinkLocale to="/returns" class="font-semibold text-accent-900 hover:underline">{{ copy.returnsLink }}</NuxtLinkLocale>
            </p>
        </InfoSection>
    </InfoPage>
</template>
