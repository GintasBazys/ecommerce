<script setup lang="ts">
import type { NavLink } from "@/types/interfaces"

import BaseButton from "~/components/Shared/BaseButton.vue"
import NuxtImage from "~/components/Shared/NuxtImage.vue"
import { useCookieConsent } from "~/composables/shared/useCookieConsent"
import { ALL_PRODUCTS_URL_HANDLE, BLOG_HANDLE, CATEGORY_HANDLE } from "~/utils/consts"

const { categories } = storeToRefs(useProductStore())
const footerCategories = computed(() => {
    const ids = new Set(categories.value.map((category) => category.id))
    return categories.value.filter((category) => !category.parentId || !ids.has(category.parentId)).slice(0, 10)
})

const LazyNewsletterComponent = defineAsyncComponent(() => import("@/components/Newsletter/NewsletterComponent.vue"))
const { localizedPath } = useLocalizedPath()

const helpLinks = computed<NavLink[]>(() => [
    { label: "FAQ", to: "/faq" },
    { label: "Order Status", to: "/order-status" },
    { label: "Returns", to: "/returns" },
    { label: "Payment & Shipping", to: "/shipping" },
    { label: "Contact Us", to: "/contact" }
].map((item) => ({ ...item, to: localizedPath(item.to) })))

const aboutLinks = computed<NavLink[]>(() => [
    { label: "About Us", to: "/about" },
    { label: "Blog", to: BLOG_HANDLE },
    { label: "Contact Us", to: "/contact" },
    { label: "Facebook", to: "https://facebook.com" },
    { label: "Instagram", to: "https://instagram.com" }
].map((item) => ({ ...item, to: localizedPath(item.to) })))

const accountLinks = computed<NavLink[]>(() => [
    { label: "My account", to: "/account" },
    { label: "Wishlist", to: "/account/wishlist" },
    { label: "Track an order", to: "/order-status" },
    { label: "Sign in", to: "/signin" },
    { label: "Create account", to: "/register" }
].map((item) => ({ ...item, to: localizedPath(item.to) })))

const allProductsPath = computed<string>(() => localizedPath(ALL_PRODUCTS_URL_HANDLE))
const privacyPath = computed<string>(() => localizedPath("/privacy"))

function getCategoryPath(handle: string): string {
    return localizedPath(`${CATEGORY_HANDLE}/${handle}`)
}

const paymentIcons = [
    { src: "/images/mastercard.svg", alt: "Mastercard" },
    { src: "/images/visa-blue.svg", alt: "Visa" }
]

const currentYear = useState<number>("footer-current-year", () => new Date().getFullYear())
const supportEmail = "info@medusa-commerce.de"
const supportPhone = "+370 600 00000"
const supportPhoneHref = "tel:+37060000000"
const { openBanner } = useCookieConsent()

const expandedMobileSections = reactive<Record<string, boolean>>({
    help: true,
    categories: true,
    about: true,
    account: true
})

function toggleMobileSection(key: "help" | "categories" | "about" | "account"): void {
    expandedMobileSections[key] = !expandedMobileSections[key]
}
</script>

<template>
    <footer class="bg-slate-900 text-white">
        <div class="mx-auto w-full max-w-7xl px-4 pt-10 pb-8 md:px-6">
            <section class="flex flex-col gap-4 border-b border-white/10 pb-6 md:flex-row md:items-center md:justify-between" aria-label="Customer support">
                <div>
                    <p class="text-lg font-semibold text-white">Need help with an order?</p>
                    <p class="mt-1 text-sm text-slate-300">Questions about products, shipping, or returns: we reply quickly.</p>
                </div>
                <div class="flex flex-wrap gap-3">
                    <NuxtLink
                        :to="`mailto:${supportEmail}`"
                        class="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-amber-200/60 hover:bg-white/5"
                    >
                        <span class="text-slate-400">Email</span> {{ supportEmail }}
                    </NuxtLink>
                    <NuxtLink
                        :to="supportPhoneHref"
                        class="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/20 px-4 text-sm font-semibold text-white transition hover:border-amber-200/60 hover:bg-white/5"
                    >
                        <span class="text-slate-400">Phone</span> {{ supportPhone }}
                    </NuxtLink>
                </div>
            </section>
            <LazyNewsletterComponent class="mt-6" />
            <div class="grid gap-2 py-7 sm:grid-cols-2 md:gap-6 lg:grid-cols-5">
                <section class="border-b border-white/10 py-3 md:border-0 md:py-0">
                    <BaseButton
                        type="button"
                        class="flex w-full items-center justify-between text-left text-sm font-bold tracking-wide text-white uppercase md:pointer-events-none"
                        @click="toggleMobileSection('help')"
                    >
                        Help & Contact
                        <span class="text-amber-300/95 md:hidden">{{ expandedMobileSections.help ? "-" : "+" }}</span>
                    </BaseButton>
                    <ul v-show="expandedMobileSections.help" class="mt-3 grid gap-2 text-sm md:mt-4">
                        <li v-for="item in helpLinks" :key="item.label">
                            <NuxtLink :to="item.to" class="text-slate-200/90 transition hover:text-white">{{ item.label }}</NuxtLink>
                        </li>
                    </ul>
                </section>

                <section class="border-b border-white/10 py-3 md:border-0 md:py-0">
                    <BaseButton
                        type="button"
                        class="flex w-full items-center justify-between text-left text-sm font-bold tracking-wide text-white uppercase md:pointer-events-none"
                        @click="toggleMobileSection('categories')"
                    >
                        Categories
                        <span class="text-amber-300/95 md:hidden">{{ expandedMobileSections.categories ? "-" : "+" }}</span>
                    </BaseButton>
                    <ul v-show="expandedMobileSections.categories" class="mt-3 grid gap-2 text-sm md:mt-4">
                        <li>
                            <NuxtLink :to="allProductsPath" class="text-slate-200/90 transition hover:text-white"
                            >All products</NuxtLink
                            >
                        </li>
                        <li v-for="category in footerCategories" :key="category.id">
                            <NuxtLink :to="getCategoryPath(category.handle)" class="text-slate-200/90 transition hover:text-white">
                                {{ category.name }}
                            </NuxtLink>
                        </li>
                    </ul>
                </section>

                <section class="border-b border-white/10 py-3 md:border-0 md:py-0">
                    <BaseButton
                        type="button"
                        class="flex w-full items-center justify-between text-left text-sm font-bold tracking-wide text-white uppercase md:pointer-events-none"
                        @click="toggleMobileSection('about')"
                    >
                        About
                        <span class="text-amber-300/95 md:hidden">{{ expandedMobileSections.about ? "-" : "+" }}</span>
                    </BaseButton>
                    <ul v-show="expandedMobileSections.about" class="mt-3 grid gap-2 text-sm md:mt-4">
                        <li v-for="item in aboutLinks" :key="item.label">
                            <NuxtLink
                                :to="item.to"
                                class="text-slate-200/90 transition hover:text-white"
                                :target="item.to.startsWith('http') ? '_blank' : undefined"
                                :rel="item.to.startsWith('http') ? 'noopener noreferrer' : undefined"
                            >
                                {{ item.label }}
                            </NuxtLink>
                        </li>
                    </ul>
                </section>

                <section class="border-b border-white/10 py-3 md:border-0 md:py-0">
                    <BaseButton
                        type="button"
                        class="flex w-full items-center justify-between text-left text-sm font-bold tracking-wide text-white uppercase md:pointer-events-none"
                        @click="toggleMobileSection('account')"
                    >
                        My account
                        <span class="text-amber-300/95 md:hidden">{{ expandedMobileSections.account ? "-" : "+" }}</span>
                    </BaseButton>
                    <ul v-show="expandedMobileSections.account" class="mt-3 grid gap-2 text-sm md:mt-4">
                        <li v-for="item in accountLinks" :key="item.label">
                            <NuxtLink :to="item.to" class="text-slate-200/90 transition hover:text-white">{{ item.label }}</NuxtLink>
                        </li>
                    </ul>
                </section>

                <section class="border-b border-white/10 py-3 md:border-0 md:py-0">
                    <p class="text-sm font-bold tracking-wide text-white uppercase">Accepted payments</p>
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
                <p class="text-sm text-slate-300/90">Copyright Gintas Bazys {{ currentYear }}. All rights reserved.</p>
                <div class="flex flex-wrap items-center gap-3">
                    <BaseButton type="button" class="text-sm font-semibold text-slate-200/90 transition hover:text-white" @click="openBanner">
                        Cookie Settings
                    </BaseButton>
                    <NuxtLink :to="privacyPath" class="text-sm font-semibold text-slate-200/90 transition hover:text-white"
                    >Privacy Policy</NuxtLink
                    >
                </div>
            </div>
        </div>
    </footer>
</template>
