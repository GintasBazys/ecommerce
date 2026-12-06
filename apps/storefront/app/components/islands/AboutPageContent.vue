<script setup lang="ts">
import type { AppLocale } from "~/utils/locale"

import InfoPage from "~/components/Shared/InfoPage.vue"
import InfoSection from "~/components/Shared/InfoSection.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { useIslandLocale } from "~/composables/shared/useIslandLocale"
import { INFO_PAGES } from "~/utils/info-pages"
import { SUPPORT_LOCATION } from "~/utils/support"

const { locale } = defineProps<{ locale: AppLocale }>()
useIslandLocale(locale)

const { localizedPath } = useLocalizedPath()
const allProductsPath = computed<string>(() => localizedPath("/category/all-products"))
const contactPath = computed<string>(() => localizedPath("/contact"))

const facts = [
    { value: "Since 2012", label: "selling online" },
    { value: SUPPORT_LOCATION, label: "where our team works" },
    { value: "International", label: "delivery to selected countries" }
]

const principles = [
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
const page = INFO_PAGES.about
</script>

<template>
    <InfoPage :page="page" :show-help="false">
        <template #actions>
            <NuxtLink :to="allProductsPath" class="ui-btn-primary">Shop all products</NuxtLink>
            <NuxtLink :to="contactPath" class="ui-btn-secondary bg-white">Contact us</NuxtLink>
        </template>

        <ul class="grid gap-3 sm:grid-cols-3" aria-label="Key facts">
            <li v-for="fact in facts" :key="fact.value" class="rounded-2xl border border-slate-200 bg-white px-5 py-4">
                <p class="text-lg font-bold text-slate-950">{{ fact.value }}</p>
                <p class="text-sm text-slate-600">{{ fact.label }}</p>
            </li>
        </ul>

        <InfoSection id="who-we-are" title="Who we are">
            <div class="grid gap-6 md:grid-cols-[minmax(0,1fr)_16rem] md:items-start">
                <div class="grid gap-4 text-base leading-7 text-slate-700">
                    <p>
                        Since 2012 we have sold a curated range of products online, with one goal: make shopping straightforward. That means
                        fewer, better products, honest information and a checkout without surprises.
                    </p>
                    <p>
                        Our team works from Vilnius, Lithuania, and ships to customers across selected countries. Every support message is answered
                        by a real person.
                    </p>
                </div>
                <NuxtImage
                    src="/images/about/about-premium.jpg"
                    alt="A bright, furnished living room"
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

        <InfoSection id="how-we-work" title="How we work">
            <ul class="grid gap-5 sm:grid-cols-3">
                <li v-for="principle in principles" :key="principle.title" class="border-t-2 border-amber-500 pt-3">
                    <h3 class="font-semibold text-slate-950">{{ principle.title }}</h3>
                    <p class="mt-1 text-sm leading-6 text-slate-600">{{ principle.text }}</p>
                </li>
            </ul>
        </InfoSection>
    </InfoPage>
</template>
