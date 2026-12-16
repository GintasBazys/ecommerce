<script setup lang="ts">
import type { InfoPageSection, InfoQuestion } from "~/types/info-page"

import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoQuestionList from "~/components/Shared/InfoQuestionList.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import { useInfoPage } from "~/composables/shared/useInfoPage"
import { useLocalizedCopy } from "~/composables/shared/useLocalizedCopy"

type ReturnsCopy = {
    sections: Record<"policy" | "howToReturn" | "damaged" | "questions", string>
    howToReturnTitle: string
    policy: { label: string; value: string }[]
    steps: { title: string; detail: string; link?: { to: string; label: string } }[]
    // The damaged-items paragraph, split around the emphasised deadline.
    damaged: { before: string; deadline: string; after: string }
    questions: InfoQuestion[]
}

const copy = useLocalizedCopy<ReturnsCopy>({
    en: {
        sections: {
            policy: "Return policy",
            howToReturn: "How to return",
            damaged: "Damaged or wrong items",
            questions: "Common questions"
        },
        howToReturnTitle: "How to return an item",
        policy: [
            { label: "Return window", value: "30 days from delivery" },
            { label: "Refund", value: "To your original payment method. Want something else? Return it and place a new order" },
            { label: "Condition", value: "Unused, with original packaging, tags and accessories" },
            { label: "Not returnable", value: "Final sale, personalized and perishable items (marked on the product page)" },
            { label: "Return shipping", value: "Free: we email you a prepaid return label" }
        ],
        steps: [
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
        ],
        damaged: {
            before: "If an item arrives damaged, defective or not as ordered, contact us within",
            deadline: "48 hours",
            after: "of delivery. Include your order number and a few photos of the issue, and we will arrange a replacement, return or refund."
        },
        questions: [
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
    },
    lt: {
        sections: {
            policy: "Grąžinimo taisyklės",
            howToReturn: "Kaip grąžinti",
            damaged: "Sugadintos ar ne tos prekės",
            questions: "Dažni klausimai"
        },
        howToReturnTitle: "Kaip grąžinti prekę",
        policy: [
            { label: "Grąžinimo terminas", value: "30 dienų nuo pristatymo" },
            { label: "Pinigų grąžinimas", value: "Į pradinį mokėjimo būdą. Norite kitos prekės? Grąžinkite šią ir pateikite naują užsakymą" },
            { label: "Būklė", value: "Nenaudota, originalioje pakuotėje, su etiketėmis ir priedais" },
            { label: "Negrąžinama", value: "Galutinio išpardavimo, personalizuotos ir greitai gendančios prekės (pažymėta prekės puslapyje)" },
            { label: "Grąžinimo siuntimas", value: "Nemokamas: el. paštu atsiunčiame apmokėtą grąžinimo etiketę" }
        ],
        steps: [
            {
                title: "Pateikite grąžinimo prašymą",
                detail: "Prisijunkite prie paskyros, atidarykite užsakymą ir pateikite prekės grąžinimo prašymą. Pirkote be registracijos? Susikurkite paskyrą su el. paštu, kurį nurodėte užsakydami, tada atidarykite užsakymą iš užsakymo būsenos puslapio. Prašymą galite atšaukti, kol gausime siuntą.",
                link: { to: "/account/orders", label: "Eiti į užsakymus" }
            },
            {
                title: "Supakuokite prekę",
                detail: "Peržiūrime prašymą ir el. paštu atsiunčiame apmokėtą grąžinimo etiketę arba paaiškiname, kodėl jo priimti negalime. Jei įmanoma, naudokite originalią pakuotę ir įdėkite visas etiketes, priedus ir įdėklus."
            },
            {
                title: "Išsiųskite atgal",
                detail: "Priklijuokite grąžinimo etiketę ir per 14 dienų nuo jos gavimo pristatykite siuntą vežėjui. Kai siunta atkeliauja, patvirtiname el. paštu."
            },
            {
                title: "Atgaukite pinigus",
                detail: "Patikrinę prekes grąžiname pinigus į pradinį mokėjimo būdą ir informuojame el. paštu. Užsakymo puslapyje paskyroje matote grąžinimo ir pinigų grąžinimo būseną."
            }
        ],
        damaged: {
            before: "Jei prekė atkeliavo sugadinta, su defektu arba ne ta, kurią užsakėte, susisiekite su mumis per",
            deadline: "48 valandas",
            after: "nuo pristatymo. Nurodykite užsakymo numerį ir pridėkite kelias problemos nuotraukas, o mes pasirūpinsime pakeitimu, grąžinimu arba pinigų grąžinimu."
        },
        questions: [
            {
                question: "Ar turiu mokėti už grąžinimo siuntimą?",
                answer: "Ne. Grąžinimas nemokamas: patvirtinę prašymą el. paštu atsiunčiame apmokėtą grąžinimo etiketę."
            },
            {
                question: "Per kiek laiko grąžinami pinigai?",
                answer: "Pinigus grąžiname per kelias darbo dienas nuo grąžintų prekių gavimo ir patikrinimo, o vos tik pinigai grąžinti, informuojame el. paštu. Tai matysite ir prie užsakymo savo paskyroje. Jūsų bankui ar mokėjimo paslaugų teikėjui gali prireikti papildomo laiko, kol lėšos atsispindės."
            },
            {
                question: "Nesu tikras, ar mano prekę galima grąžinti. Ką daryti?",
                answer: "Prieš siųsdami prekę susisiekite su mumis ir patvirtinsime, ar ją galima grąžinti."
            }
        ]
    }
})

const sections: InfoPageSection[] = [
    { id: "return-policy", label: copy.sections.policy },
    { id: "how-to-return", label: copy.sections.howToReturn },
    { id: "damaged-items", label: copy.sections.damaged },
    { id: "return-questions", label: copy.sections.questions }
]
const page = useInfoPage("returns")
</script>

<template>
    <InfoPage :page="page" :sections="sections">
        <InfoSection id="return-policy" :title="copy.sections.policy">
            <dl class="divide-y divide-slate-200 border-y border-slate-200 text-sm sm:text-base">
                <div v-for="row in copy.policy" :key="row.label" class="grid gap-1 py-3 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4">
                    <dt class="font-semibold text-ink-primary">{{ row.label }}</dt>
                    <dd class="text-ink-secondary">{{ row.value }}</dd>
                </div>
            </dl>
        </InfoSection>

        <InfoSection id="how-to-return" :title="copy.howToReturnTitle">
            <ol class="grid gap-4">
                <li v-for="(step, index) in copy.steps" :key="step.title" class="flex gap-4">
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

        <InfoSection id="damaged-items" :title="copy.sections.damaged">
            <p class="text-base leading-7 text-ink-secondary">
                {{ copy.damaged.before }} <strong class="text-ink-primary">{{ copy.damaged.deadline }}</strong> {{ copy.damaged.after }}
            </p>
        </InfoSection>

        <InfoSection id="return-questions" :title="copy.sections.questions">
            <InfoQuestionList :items="copy.questions" />
        </InfoSection>
    </InfoPage>
</template>
