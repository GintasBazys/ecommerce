<script setup lang="ts">
// The site chrome around every screen: head tags, header, footer, cookie banner and snackbar.
// app.vue wraps pages in it and error.vue wraps error screens, so a 404 keeps the navigation and lang.
import BaseHeader from "@/components/Header/BaseHeader.vue"
import RegionAvailabilityNotice from "@/components/Shared/RegionAvailabilityNotice.vue"
import { useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"

const { organizationSchema, websiteSchema } = useSiteIdentity()
const LazyAppFooter = defineAsyncComponent(() => import("@/components/Footer/AppFooter.vue"))
const LazyCookieBanner = defineAsyncComponent(() => import("@/components/Shared/CookieBanner.vue"))
const LazyAppSnackbar = defineAsyncComponent(() => import("@/components/Shared/AppSnackbar.vue"))
// The scrollbar is styled only with the standard scrollbar-color/width. Chrome ignores ::-webkit-scrollbar
// once scrollbar-color is set, so those rules only ever reached Safari, where they made page scrolling janky.
const appShellInlineCss =`html{font-family:Archivo,Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;scrollbar-color:rgba(120,53,15,.78) rgba(241,245,249,.96);scrollbar-gutter:stable;scrollbar-width:thin}main{padding-top:var(--site-header-offset,64px)}button{cursor:pointer}@media screen and (-webkit-min-device-pixel-ratio:0){input,select,textarea{font-size:16px}}`

useHead({
    htmlAttrs: {
        lang: "en"
    },
    link: [
        { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
        { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
        { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16x16.png" },
        { rel: "manifest", href: "/site.webmanifest" }
    ],
    style: [{ key: "app-shell-inline-css", textContent: appShellInlineCss }]
})

useStructuredData(() => [organizationSchema.value, websiteSchema.value], "global-structured-data")

// After client-side navigation to another page, move focus to the new page's main content, as a full page
// load would: otherwise it stays on a link that may no longer exist and screen readers announce nothing.
// Query-only changes (filters, sorting, pagination) and links to an anchor keep focus where it is.
const nuxtApp = useNuxtApp()
const route = useRoute()
let lastPath = route.path

const removePageFinishHook = nuxtApp.hook("page:finish", () => {
    if (!import.meta.client || route.path === lastPath) {
        return
    }

    lastPath = route.path

    if (!route.hash) {
        document.getElementById("main-content")?.focus({ preventScroll: true })
    }
})

onBeforeUnmount(removePageFinishHook)
</script>

<template>
    <a
        href="#main-content"
        class="sr-only z-110 rounded-full bg-white text-sm font-semibold text-slate-950 shadow-lg focus:not-sr-only focus:fixed focus:top-2 focus:left-3 focus:px-5 focus:py-3 focus:ring-2 focus:ring-amber-400 focus:outline-hidden"
    >
        Skip to main content
    </a>
    <NuxtLoadingIndicator />
    <BaseHeader />
    <RegionAvailabilityNotice />
    <slot />
    <LazyCookieBanner />
    <LazyAppSnackbar />
    <LazyAppFooter />
</template>
