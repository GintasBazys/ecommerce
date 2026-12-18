import type { InfoPageContent } from "~/types/info-page"

import { createBreadcrumbSchema, useSiteIdentity, useStructuredData } from "~/composables/shared/useStructuredData"

// Meta tags, a self-canonical, and breadcrumb structured data for a help or policy page.
export function useInfoPageSeo(page: InfoPageContent): void {
    const { pageUrl } = useSiteIdentity()
    const { t } = useI18n()

    const canonicalUrl = computed<string>(() => pageUrl(page.path))

    useSeoMeta({
        title: page.metaTitle,
        description: page.description,
        ogTitle: page.metaTitle,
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
