import type { InfoPageContent } from "~/utils/info-pages"

import { createBreadcrumbSchema, useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"

// Meta tags, a self-canonical, and breadcrumb structured data for a help or policy page.
export function useInfoPageSeo(page: InfoPageContent): void {
    const { siteName, pageUrl } = useSiteIdentity()
    const { t } = useI18n()

    const canonicalUrl = computed<string>(() => pageUrl(page.path))
    const metaTitle = computed<string>(() => `${page.metaTitle} | ${siteName.value}`)

    useSeoMeta({
        title: metaTitle,
        description: page.description,
        ogTitle: metaTitle,
        ogDescription: page.description,
        ogType: "website",
        ogUrl: canonicalUrl
    })

    useHead(() => ({
        link: [{ rel: "canonical", href: canonicalUrl.value }]
    }))

    useStructuredData(
        () =>
            createBreadcrumbSchema(
                [
                    { name: t("nav.home"), path: "/" },
                    { name: page.breadcrumbLabel, path: page.path }
                ],
                pageUrl
            ),
        "info-page-structured-data"
    )
}
