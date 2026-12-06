<script setup lang="ts">
import { BLOG_PATH } from "~~/shared/blog"

// Body of the 404 page and the fatal error page: status, a short explanation, a primary way back
// (the `primary` slot) and links into the main parts of the store.
const { status, title, message } = defineProps<{
    status: number | string
    title: string
    message: string
}>()

const { localizedPath } = useLocalizedPath()
const specialOffersPath = computed<string>(() => localizedPath("/special-offers"))
const allProductsPath = computed<string>(() => localizedPath("/category/all-products"))

const helpLinks = computed(() => [
    { label: "Blog", to: localizedPath(BLOG_PATH) },
    { label: "FAQ", to: localizedPath("/faq") },
    { label: "Payment & Shipping", to: localizedPath("/shipping") },
    { label: "Returns", to: localizedPath("/returns") },
    { label: "Contact us", to: localizedPath("/contact") }
])
</script>

<template>
    <div class="bg-slate-50 px-4 py-12 sm:px-6 sm:py-16">
        <div class="mx-auto max-w-2xl text-center">
            <p class="text-sm font-bold tracking-wider text-amber-700 uppercase">Error {{ status }}</p>
            <h1 class="mt-2 text-3xl leading-tight font-bold tracking-tight text-slate-950 sm:text-4xl">{{ title }}</h1>
            <p class="mx-auto mt-3 max-w-xl text-base leading-7 text-slate-600">{{ message }}</p>
            <slot name="details" />

            <div class="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <slot name="primary" />
                <NuxtLink :to="allProductsPath" class="ui-btn-secondary bg-white px-6">Shop all products</NuxtLink>
                <NuxtLink :to="specialOffersPath" class="ui-btn-secondary bg-white px-6">Browse offers</NuxtLink>
            </div>

            <nav class="mt-10 border-t border-slate-200 pt-6" aria-label="Help">
                <p class="text-sm font-semibold text-slate-950">Looking for help?</p>
                <ul class="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
                    <li v-for="link in helpLinks" :key="link.label">
                        <NuxtLink :to="link.to" class="text-slate-600 hover:text-amber-900 hover:underline">{{ link.label }}</NuxtLink>
                    </li>
                </ul>
            </nav>
        </div>
    </div>
</template>
