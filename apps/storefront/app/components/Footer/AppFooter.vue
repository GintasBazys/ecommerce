<script setup lang="ts">
import type { NavLink } from "@/types/interfaces"

import BaseButton from "~/components/Shared/BaseButton.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { useCookieConsent } from "~/composables/shared/useCookieConsent"
import { getTopLevelCategories } from "~/utils/categories"
import { ALL_PRODUCTS_URL_HANDLE, categoryPagePath } from "~/utils/consts"
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_HREF } from "~/utils/support"
import { BLOG_PATH } from "~~/shared/blog"

const { t } = useI18n()

const { categories } = storeToRefs(useProductStore())
const footerCategories = computed(() => getTopLevelCategories(categories.value).slice(0, 10))

const LazyNewsletterComponent = defineAsyncComponent(() => import("@/components/Newsletter/NewsletterComponent.vue"))

const helpLinks: NavLink[] = [
    { label: t("nav.faq"), to: "/faq" },
    { label: t("nav.orderStatus"), to: "/order-status" },
    { label: t("nav.returns"), to: "/returns" },
    { label: t("nav.paymentShipping"), to: "/shipping" },
    { label: t("nav.contactUs"), to: "/contact" }
]

const aboutLinks: NavLink[] = [
    { label: t("nav.aboutUs"), to: "/about" },
    { label: t("nav.blog"), to: BLOG_PATH },
    { label: t("nav.contactUs"), to: "/contact" },
    { label: "Facebook", to: "https://facebook.com" },
    { label: "Instagram", to: "https://instagram.com" }
]

const accountLinks: NavLink[] = [
    { label: t("nav.myAccount"), to: "/account" },
    { label: t("nav.wishlist"), to: "/account/wishlist" },
    { label: t("nav.trackOrder"), to: "/order-status" },
    { label: t("nav.signIn"), to: "/signin" },
    { label: t("nav.createAccount"), to: "/register" }
]

const paymentIcons = [
    { src: "/images/mastercard.svg", alt: "Mastercard" },
    { src: "/images/visa-blue.svg", alt: "Visa" }
]

const currentYear = useState<number>("footer-current-year", () => new Date().getFullYear())
const { openBanner } = useCookieConsent()

type FooterSectionKey = "help" | "categories" | "about" | "account"

type FooterSection = {
    key: FooterSectionKey
    title: string
    links: NavLink[]
}

const sections = computed<FooterSection[]>(() => [
    { key: "help", title: t("footer.help"), links: helpLinks },
    {
        key: "categories",
        title: t("nav.categories"),
        links: [
            { label: t("nav.allProducts"), to: ALL_PRODUCTS_URL_HANDLE },
            ...footerCategories.value.map((category) => ({ label: category.name, to: categoryPagePath(category.handle) }))
        ]
    },
    { key: "about", title: t("footer.about"), links: aboutLinks },
    { key: "account", title: t("nav.myAccount"), links: accountLinks }
])

// Below md each link list collapses under a disclosure button; from md up the lists always show and the
// headings are plain text, so there is no control that does nothing.
const expandedMobileSections = reactive<Record<FooterSectionKey, boolean>>({
    help: true,
    categories: true,
    about: true,
    account: true
})

const sectionIdPrefix = useId()

function toggleMobileSection(key: FooterSectionKey): void {
    expandedMobileSections[key] = !expandedMobileSections[key]
}

function isExternal(to: string): boolean {
    return to.startsWith("http")
}
</script>

<template>
    <footer class="bg-slate-900 text-white">
        <div class="mx-auto w-full max-w-7xl px-4 pt-10 pb-8 md:px-6">
            <section class="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-center md:justify-between" :aria-label="$t('footer.support')">
                <div>
                    <p class="text-lg font-semibold text-white">{{ $t("footer.needHelp") }}</p>
                    <p class="mt-1 text-sm text-slate-300">{{ $t("footer.needHelpText") }}</p>
                </div>
                <div class="flex flex-wrap gap-3">
                    <NuxtLink
                        :to="`mailto:${SUPPORT_EMAIL}`"
                        class="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-accent-200/60 hover:bg-white/5"
                    >
                        <span class="text-slate-400">{{ $t("common.email") }}</span> {{ SUPPORT_EMAIL }}
                    </NuxtLink>
                    <NuxtLink
                        :to="SUPPORT_PHONE_HREF"
                        class="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-accent-200/60 hover:bg-white/5"
                    >
                        <span class="text-slate-400">{{ $t("common.phone") }}</span> {{ SUPPORT_PHONE }}
                    </NuxtLink>
                </div>
            </section>
            <LazyNewsletterComponent class="mt-6" />
            <div class="grid gap-2 py-7 sm:grid-cols-2 md:gap-6 lg:grid-cols-5">
                <section v-for="section in sections" :key="section.key" class="border-b border-white/10 py-3 md:border-0 md:py-0">
                    <h2 class="text-sm font-bold tracking-wide text-white uppercase">
                        <button
                            type="button"
                            class="flex w-full items-center justify-between text-left uppercase focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden md:hidden"
                            :aria-expanded="expandedMobileSections[section.key] ? 'true' : 'false'"
                            :aria-controls="`${sectionIdPrefix}-${section.key}`"
                            @click="toggleMobileSection(section.key)"
                        >
                            {{ section.title }}
                            <span class="text-accent-300/95" aria-hidden="true">{{ expandedMobileSections[section.key] ? "-" : "+" }}</span>
                        </button>
                        <span class="hidden md:inline">{{ section.title }}</span>
                    </h2>
                    <ul
                        :id="`${sectionIdPrefix}-${section.key}`"
                        class="mt-3 gap-2 text-sm md:mt-4 md:grid"
                        :class="expandedMobileSections[section.key] ? 'grid' : 'hidden'"
                    >
                        <li v-for="item in section.links" :key="item.label">
                            <NuxtLinkLocale
                                :to="item.to"
                                class="text-slate-200/90 transition hover:text-white"
                                :target="isExternal(item.to) ? '_blank' : undefined"
                                :rel="isExternal(item.to) ? 'noopener noreferrer' : undefined"
                            >
                                {{ item.label }}<span v-if="isExternal(item.to)" class="sr-only"> {{ $t("common.opensInNewTab") }}</span>
                            </NuxtLinkLocale>
                        </li>
                    </ul>
                </section>

                <section class="border-b border-white/10 py-3 md:border-0 md:py-0">
                    <h2 class="text-sm font-bold tracking-wide text-white uppercase">{{ $t("footer.acceptedPayments") }}</h2>
                    <div class="mt-3 flex flex-wrap gap-2 md:mt-4">
                        <div
                            v-for="item in paymentIcons"
                            :key="item.alt"
                            class="flex h-10 w-16 items-center justify-center rounded-lg bg-white p-1.5"
                        >
                            <NuxtImage :src="item.src" :alt="item.alt" width="56" height="30" loading="lazy" />
                        </div>
                    </div>
                </section>
            </div>

            <div class="flex flex-wrap items-center justify-between gap-3 border-t border-white/15 px-1 pt-6">
                <p class="text-sm text-slate-300/90">{{ $t("footer.copyright", { year: currentYear }) }}</p>
                <div class="flex flex-wrap items-center gap-3">
                    <BaseButton type="button" class="text-sm font-semibold text-slate-200/90 transition hover:text-white" @click="openBanner">
                        {{ $t("footer.cookieSettings") }}
                    </BaseButton>
                    <NuxtLinkLocale to="/privacy" class="text-sm font-semibold text-slate-200/90 transition hover:text-white"
                    >{{ $t("footer.privacyPolicy") }}</NuxtLinkLocale
                    >
                </div>
            </div>
        </div>
    </footer>
</template>
