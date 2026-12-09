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
</script>

<template>
    <NuxtLoadingIndicator />
    <BaseHeader />
    <RegionAvailabilityNotice />
    <slot />
    <LazyCookieBanner />
    <LazyAppSnackbar />
    <LazyAppFooter />
</template>
