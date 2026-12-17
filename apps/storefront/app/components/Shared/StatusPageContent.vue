<script setup lang="ts">
import { ALL_PRODUCTS_URL_HANDLE } from "~/utils/consts"
import { BLOG_PATH } from "~~/shared/blog"

// Body of the 404 page and the fatal error page: status, a short explanation, a primary way back
// (the `primary` slot) and links into the main parts of the store.
const { status, title, message } = defineProps<{
    status: number | string
    title: string
    message: string
}>()

const helpLinks = computed(() => [
    { label: "Blog", to: BLOG_PATH },
    { label: "FAQ", to: "/faq" },
    { label: "Payment & Shipping", to: "/shipping" },
    { label: "Returns", to: "/returns" },
    { label: "Contact us", to: "/contact" }
])
</script>

<template>
    <div class="bg-surface-soft px-4 py-12 sm:px-6 sm:py-16">
        <div class="mx-auto max-w-2xl text-center">
            <p class="text-sm font-bold tracking-wider text-accent-700 uppercase">Error {{ status }}</p>
            <h1 class="mt-2 text-3xl leading-tight font-bold tracking-tight text-ink-primary sm:text-4xl">{{ title }}</h1>
            <p class="mx-auto mt-3 max-w-xl text-base leading-7 text-ink-muted">{{ message }}</p>
            <slot name="details" />

            <div class="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <slot name="primary" />
                <NuxtLinkLocale :to="ALL_PRODUCTS_URL_HANDLE" class="ui-btn-secondary bg-white px-6">Shop all products</NuxtLinkLocale>
                <NuxtLinkLocale to="/special-offers" class="ui-btn-secondary bg-white px-6">Browse offers</NuxtLinkLocale>
            </div>

            <nav class="mt-10 border-t border-slate-200 pt-6" aria-label="Help">
                <p class="text-sm font-semibold text-ink-primary">Looking for help?</p>
                <ul class="mt-3 flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm">
                    <li v-for="link in helpLinks" :key="link.label">
                        <NuxtLinkLocale :to="link.to" class="text-ink-muted hover:text-accent-900 hover:underline">{{ link.label }}</NuxtLinkLocale>
                    </li>
                </ul>
            </nav>
        </div>
    </div>
</template>
