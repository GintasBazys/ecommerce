<script setup lang="ts">
import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { useInfoPage } from "~/composables/shared/useInfoPage"
import { useLocalizedCopy } from "~/composables/shared/useLocalizedCopy"
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"

type AboutCopy = {
    shopAll: string
    contact: string
    factsLabel: string
    facts: { value: string; label: string }[]
    whoWeAre: string
    whoWeAreText: string[]
    imageAlt: string
    howWeWork: string
    principles: { title: string; text: string }[]
}

const copy = useLocalizedCopy<AboutCopy>({
    en: {
        shopAll: "Shop all products",
        contact: "Contact us",
        factsLabel: "Key facts",
        facts: [
            { value: "Since 2012", label: "selling online" },
            { value: "Vilnius, Lithuania", label: "where our team works" },
            { value: "International", label: "delivery to selected countries" }
        ],
        whoWeAre: "Who we are",
        whoWeAreText: [
            "Since 2012 we have sold a curated range of products online, with one goal: make shopping straightforward. That means fewer, better products, honest information and a checkout without surprises.",
            "Our team works from Vilnius, Lithuania, and ships to customers across selected countries. Every support message is answered by a real person."
        ],
        imageAlt: "A bright, furnished living room",
        howWeWork: "How we work",
        principles: [
            {
                title: "A focused selection",
                text: "We choose products for quality, usefulness and long-term value instead of stocking everything."
            },
            {
                title: "Clear information",
                text: "Product details, prices and delivery terms are written to be easy to compare before you buy."
            },
            {
                title: "Support after checkout",
                text: "Real people help with orders, delivery and returns, before and after your purchase."
            }
        ]
    },
    lt: {
        shopAll: "Visos prekės",
        contact: "Susisiekite su mumis",
        factsLabel: "Svarbiausi faktai",
        facts: [
            { value: "Nuo 2012 m.", label: "prekiaujame internetu" },
            { value: "Vilnius, Lietuva", label: "čia dirba mūsų komanda" },
            { value: "Tarptautinis", label: "pristatymas į pasirinktas šalis" }
        ],
        whoWeAre: "Kas mes esame",
        whoWeAreText: [
            "Nuo 2012 m. internetu prekiaujame kruopščiai atrinktomis prekėmis turėdami vieną tikslą: kad apsipirkti būtų paprasta. Tai reiškia mažiau, bet geresnių prekių, sąžiningą informaciją ir atsiskaitymą be staigmenų.",
            "Mūsų komanda dirba Vilniuje ir siunčia prekes klientams į pasirinktas šalis. Į kiekvieną klausimą atsako tikras žmogus."
        ],
        imageAlt: "Šviesus, apstatytas svetainės kambarys",
        howWeWork: "Kaip dirbame",
        principles: [
            {
                title: "Atrinktas asortimentas",
                text: "Prekes renkamės pagal kokybę, naudingumą ir ilgalaikę vertę, o ne siūlome visko po truputį."
            },
            {
                title: "Aiški informacija",
                text: "Prekių aprašymai, kainos ir pristatymo sąlygos parašytos taip, kad jas būtų lengva palyginti prieš perkant."
            },
            {
                title: "Pagalba ir po pirkimo",
                text: "Tikri žmonės padeda dėl užsakymų, pristatymo ir grąžinimų tiek prieš pirkimą, tiek po jo."
            }
        ]
    }
})
const page = useInfoPage("about")
</script>

<template>
    <InfoPage :page="page" :show-help="false">
        <template #actions>
            <NuxtLinkLocale :to="ALL_PRODUCTS_URL_HANDLE" class="ui-btn-primary">{{ copy.shopAll }}</NuxtLinkLocale>
            <NuxtLinkLocale to="/contact" class="ui-btn-secondary bg-white">{{ copy.contact }}</NuxtLinkLocale>
        </template>

        <ul class="grid gap-3 sm:grid-cols-3" :aria-label="copy.factsLabel">
            <li v-for="fact in copy.facts" :key="fact.value" class="rounded-2xl border border-slate-200 bg-white px-5 py-4">
                <p class="text-lg font-bold text-ink-primary">{{ fact.value }}</p>
                <p class="text-sm text-ink-muted">{{ fact.label }}</p>
            </li>
        </ul>

        <InfoSection id="who-we-are" :title="copy.whoWeAre">
            <div class="grid gap-6 md:grid-cols-[minmax(0,1fr)_16rem] md:items-start">
                <div class="grid gap-4 text-base leading-7 text-ink-secondary">
                    <p v-for="paragraph in copy.whoWeAreText" :key="paragraph">{{ paragraph }}</p>
                </div>
                <NuxtImage
                    src="/images/about/about-premium.jpg"
                    :alt="copy.imageAlt"
                    width="512"
                    height="384"
                    sizes="xs:92vw md:256px"
                    densities="x1 x2"
                    format="webp"
                    quality="70"
                    loading="lazy"
                    decoding="async"
                    class="aspect-4/3 w-full rounded-xl object-cover"
                />
            </div>
        </InfoSection>

        <InfoSection id="how-we-work" :title="copy.howWeWork">
            <ul class="grid gap-5 sm:grid-cols-3">
                <li v-for="principle in copy.principles" :key="principle.title" class="border-t-2 border-accent-500 pt-3">
                    <h3 class="font-semibold text-ink-primary">{{ principle.title }}</h3>
                    <p class="mt-1 text-sm leading-6 text-ink-muted">{{ principle.text }}</p>
                </li>
            </ul>
        </InfoSection>
    </InfoPage>
</template>
