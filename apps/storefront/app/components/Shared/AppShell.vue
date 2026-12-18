<script setup lang="ts">
// The site chrome around every screen: head tags, header, footer, cookie banner and snackbar.
// app.vue wraps pages in it and error.vue wraps error screens, so a 404 keeps the navigation and lang.
import BaseHeader from "@/components/Header/BaseHeader.vue"
import RegionAvailabilityNotice from "@/components/Shared/RegionAvailabilityNotice.vue"
import { useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"
import { MAIN_CONTENT_ID } from "~/utils/mainContent"
import { isIndexablePage } from "~~/i18n/pages"

const { siteName, organizationSchema, websiteSchema, absoluteUrl } = useSiteIdentity()
const { locales, defaultLocale, localeProperties } = useI18n()
const switchLocalePath = useSwitchLocalePath()
const getRouteBaseName = useRouteBaseName()
const route = useRoute()

type AlternateLink = { key: string, rel: "alternate", hreflang: string, href: string }

// One hreflang link per language version of this page, plus x-default for the English one. Built here rather
// than with useLocaleHead's SEO tags: pages set their own canonical URL, and these use the configured site URL
// rather than a separate i18n base URL. Only indexable pages get them: private and noindex pages (i18n/pages.ts)
// and the 404 page are kept out of search results, so they have no language versions to point to.
const alternateLinks = computed<AlternateLink[]>(() => {
    if (!isIndexablePage(getRouteBaseName(route))) {
        return []
    }

    return locales.value.flatMap((locale): AlternateLink[] => {
        const path = switchLocalePath(locale.code)
        if (!path || !locale.language) {
            return []
        }

        const href = absoluteUrl(path)
        const link: AlternateLink = { key: `hreflang-${locale.code}`, rel: "alternate", hreflang: locale.language, href }
        return locale.code === defaultLocale ? [link, { key: "hreflang-x-default", rel: "alternate", hreflang: "x-default", href }] : [link]
    })
})
const LazyAppFooter = defineAsyncComponent(() => import("@/components/Footer/AppFooter.vue"))
const LazyCookieBanner = defineAsyncComponent(() => import("@/components/Shared/CookieBanner.vue"))
const LazyAppSnackbar = defineAsyncComponent(() => import("@/components/Shared/AppSnackbar.vue"))
// The scrollbar is styled only with the standard scrollbar-color/width. Chrome ignores ::-webkit-scrollbar
// once scrollbar-color is set, so those rules only ever reached Safari, where they made page scrolling janky.
const appShellInlineCss =`html{font-family:Archivo,Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;scrollbar-color:rgba(120,53,15,.78) rgba(241,245,249,.96);scrollbar-gutter:stable;scrollbar-width:thin}main{padding-top:var(--site-header-offset,64px)}button{cursor:pointer}@media screen and (-webkit-min-device-pixel-ratio:0){input,select,textarea{font-size:16px}}`

useHead({
    link: [
        { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
        { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32x32.png" },
        { rel: "icon", type: "image/png", sizes: "16x16", href: "/favicon-16x16.png" },
        { rel: "manifest", href: "/site.webmanifest" }
    ],
    style: [{ key: "app-shell-inline-css", textContent: appShellInlineCss }]
})

// Pages set only their own title; the shop's name is added here, once, and is the whole title of a page with none.
useHead(() => ({
    htmlAttrs: { lang: localeProperties.value.language },
    titleTemplate: (title?: string) => (title ? `${title} | ${siteName.value}` : siteName.value),
    meta: [{ key: "og:site_name", property: "og:site_name", content: siteName.value }],
    link: alternateLinks.value
}))

useStructuredData(() => [organizationSchema.value, websiteSchema.value], "global-structured-data")
</script>

<template>
    <a
        :href="`#${MAIN_CONTENT_ID}`"
        class="sr-only z-110 rounded-full bg-white text-sm font-semibold text-ink-primary shadow-panel focus:not-sr-only focus:fixed focus:top-2 focus:left-3 focus:px-5 focus:py-3 focus:ring-2 focus:ring-focus focus:outline-hidden"
    >
        {{ $t("common.skipToContent") }}
    </a>
    <NuxtLoadingIndicator />
    <BaseHeader />
    <RegionAvailabilityNotice />
    <!-- The page's main landmark: the skip link and the focus-main-on-navigate plugin target it. -->
    <main :id="MAIN_CONTENT_ID" tabindex="-1" class="outline-hidden">
        <slot />
    </main>
    <LazyCookieBanner />
    <LazyAppSnackbar />
    <LazyAppFooter />
</template>
